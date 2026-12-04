import hashlib
import hmac
import json
from decimal import Decimal

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import Order, Payment, User
from app.schemas.api import RazorpayVerification
from app.security import get_current_user, require_roles
from app.services.order_lifecycle import record_status

router = APIRouter(prefix="/payments", tags=["payments"])
RAZORPAY_API = "https://api.razorpay.com/v1"


@router.get("/config")
def payment_configuration():
    return {
        "razorpay_available": settings.razorpay_configured,
        "currency": "INR",
    }


def require_gateway() -> tuple[str, str]:
    key_id = settings.razorpay_key_id
    key_secret = settings.razorpay_key_secret
    if not key_id or not key_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Razorpay credentials are not configured.",
        )
    return key_id, key_secret


def gateway_request(method: str, path: str, **kwargs):
    key_id, key_secret = require_gateway()
    try:
        response = httpx.request(
            method,
            f"{RAZORPAY_API}{path}",
            auth=(key_id, key_secret),
            timeout=15.0,
            **kwargs,
        )
    except httpx.HTTPError as error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The payment provider could not be reached. No payment status was changed.",
        ) from error
    if not response.is_success:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The payment provider rejected the request. No payment status was changed.",
        )
    return response.json()


@router.post("/razorpay/{order_id}")
def create_razorpay_order(
    order_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    key_id, _ = require_gateway()
    order = db.query(Order).filter(Order.id == order_id).one_or_none()
    if order is None or (user.role.name != "admin" and order.user_id != user.id):
        raise HTTPException(status_code=404, detail="Order was not found.")
    payment = db.query(Payment).filter(Payment.order_id == order.id).one()
    if payment.provider != "razorpay" or payment.status != "pending":
        raise HTTPException(status_code=409, detail="This order is not awaiting a Razorpay payment.")
    if payment.provider_order_id:
        raise HTTPException(status_code=409, detail="A payment session has already been created for this order.")
    amount_paise = int((payment.amount * Decimal("100")).to_integral_value())
    provider_order = gateway_request(
        "POST",
        "/orders",
        json={
            "amount": amount_paise,
            "currency": "INR",
            "receipt": order.order_number,
            "notes": {"foodie_order_id": str(order.id)},
        },
    )
    provider_order_id = provider_order.get("id")
    if not provider_order_id or provider_order.get("amount") != amount_paise:
        raise HTTPException(status_code=502, detail="Payment provider returned an invalid order response.")
    payment.provider_order_id = provider_order_id
    payment.status = "created"
    db.commit()
    return {
        "key_id": key_id,
        "provider_order_id": provider_order_id,
        "amount": amount_paise,
        "currency": "INR",
    }


@router.post("/verify")
def verify_razorpay_payment(
    payload: RazorpayVerification,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _, key_secret = require_gateway()
    provider_order_id = payload.razorpay_order_id
    provider_payment_id = payload.razorpay_payment_id
    signature = payload.razorpay_signature
    payment = (
        db.query(Payment)
        .join(Order)
        .filter(Payment.provider_order_id == provider_order_id, Order.user_id == user.id)
        .one_or_none()
    )
    if payment is None or payment.status not in {"created", "pending"}:
        raise HTTPException(status_code=404, detail="The pending payment was not found.")
    message = f"{provider_order_id}|{provider_payment_id}".encode("utf-8")
    expected_signature = hmac.new(
        key_secret.encode("utf-8"),
        message,
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(expected_signature, signature):
        raise HTTPException(status_code=400, detail="Payment signature verification failed.")
    provider_payment = gateway_request("GET", f"/payments/{provider_payment_id}")
    expected_amount = int((payment.amount * Decimal("100")).to_integral_value())
    if (
        provider_payment.get("order_id") != provider_order_id
        or provider_payment.get("amount") != expected_amount
        or provider_payment.get("currency") != "INR"
    ):
        raise HTTPException(status_code=400, detail="The payment details do not match this order.")
    if provider_payment.get("status") == "authorized":
        provider_payment = gateway_request(
            "POST",
            f"/payments/{provider_payment_id}/capture",
            json={"amount": expected_amount, "currency": "INR"},
        )
    if provider_payment.get("status") != "captured":
        return {"status": "pending", "message": "The provider has not confirmed captured funds yet."}
    payment.provider_payment_id = provider_payment_id
    payment.status = "captured"
    record_status(payment.order, "confirmed", user.id, "Payment captured.")
    db.commit()
    return {"status": payment.status, "order_id": payment.order_id}


@router.post("/{payment_id}/refund")
def request_refund(
    payment_id: int,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    require_gateway()
    payment = db.query(Payment).filter(Payment.id == payment_id).one_or_none()
    if payment is None:
        raise HTTPException(status_code=404, detail="Payment was not found.")
    if payment.status != "captured" or not payment.provider_payment_id:
        raise HTTPException(status_code=409, detail="Only captured Razorpay payments can be refunded.")
    result = gateway_request(
        "POST",
        f"/payments/{payment.provider_payment_id}/refund",
        json={"amount": int((payment.amount * Decimal("100")).to_integral_value())},
    )
    if not result.get("id"):
        raise HTTPException(status_code=502, detail="The payment provider did not return a refund reference.")
    payment.status = "refund_pending"
    db.commit()
    return {"payment_id": payment.id, "refund_id": result["id"], "status": payment.status}


@router.post("/razorpay/webhook", status_code=status.HTTP_200_OK)
async def razorpay_webhook(
    request: Request,
    db: Session = Depends(get_db),
    signature: str | None = Header(default=None, alias="X-Razorpay-Signature"),
):
    webhook_secret = settings.razorpay_webhook_secret
    if not webhook_secret:
        raise HTTPException(status_code=503, detail="Razorpay webhooks are not configured.")
    body = await request.body()
    if not signature:
        raise HTTPException(status_code=400, detail="Webhook signature is required.")
    expected = hmac.new(webhook_secret.encode(), body, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, signature):
        raise HTTPException(status_code=400, detail="Webhook signature verification failed.")
    try:
        event = json.loads(body)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Webhook payload is not valid JSON.") from None
    event_name = event.get("event")
    entity = event.get("payload", {}).get("payment", {}).get("entity", {})
    if event_name == "payment.captured":
        payment = db.query(Payment).filter(Payment.provider_order_id == entity.get("order_id")).one_or_none()
        if payment is None:
            return {"received": True, "processed": False}
        expected_amount = int((payment.amount * Decimal("100")).to_integral_value())
        if entity.get("amount") != expected_amount or entity.get("currency") != "INR":
            raise HTTPException(status_code=400, detail="Captured payment amount does not match the order.")
        payment.provider_payment_id = entity.get("id")
        payment.status = "captured"
        record_status(payment.order, "confirmed", None, "Payment captured.")
        db.commit()
    elif event_name == "refund.processed":
        refund = event.get("payload", {}).get("refund", {}).get("entity", {})
        payment = db.query(Payment).filter(Payment.provider_payment_id == refund.get("payment_id")).one_or_none()
        if payment:
            payment.status = "refunded"
            db.commit()
    return {"received": True, "processed": event_name in {"payment.captured", "refund.processed"}}

