import html
import secrets
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.database import get_db
from app.models import (
    Address,
    Cart,
    CartItem,
    Coupon,
    Delivery,
    Order,
    OrderItem,
    Payment,
    Product,
    Restaurant,
    User,
)
from app.schemas.api import CancelOrderInput, OrderCreate, OrderItemRead, OrderRead, OrderStatusEventRead
from app.security import get_current_user, require_roles
from app.services.order_lifecycle import record_status

router = APIRouter(prefix="/orders", tags=["orders"])
CENT = Decimal("0.01")


def money(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def order_read(order: Order) -> OrderRead:
    return OrderRead(
        id=order.id,
        order_number=order.order_number,
        restaurant_id=order.restaurant_id,
        status=order.status,
        cancellation_reason=order.cancellation_reason,
        payment_method=order.payment.provider if order.payment else None,
        payment_status=order.payment.status if order.payment else None,
        subtotal=order.subtotal,
        tax=order.tax,
        delivery_fee=order.delivery_fee,
        discount=order.discount,
        total=order.total,
        created_at=order.created_at,
        items=[OrderItemRead(
            product_id=item.product_id,
            product_name=item.product_name,
            unit_price=item.unit_price,
            quantity=item.quantity,
        ) for item in order.items],
        status_history=[OrderStatusEventRead.model_validate(event) for event in order.status_history],
    )


def load_order_query(db: Session):
    return db.query(Order).options(joinedload(Order.items))


@router.post("", response_model=OrderRead, status_code=status.HTTP_201_CREATED)
def create_order(
    payload: OrderCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.payment_method == "razorpay" and not settings.razorpay_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Online payments are not configured. Choose cash on delivery or contact the administrator.",
        )
    address = db.query(Address).filter(Address.id == payload.address_id, Address.user_id == user.id).one_or_none()
    if address is None:
        raise HTTPException(status_code=404, detail="Choose one of your saved delivery addresses.")
    cart = (
        db.query(Cart)
        .options(joinedload(Cart.items).joinedload(CartItem.product).joinedload(Product.restaurant))
        .filter(Cart.user_id == user.id)
        .one_or_none()
    )
    if cart is None or not cart.items:
        raise HTTPException(status_code=409, detail="Your cart is empty.")
    products = [item.product for item in cart.items]
    restaurant_ids = {product.restaurant_id for product in products}
    if len(restaurant_ids) != 1:
        raise HTTPException(status_code=409, detail="An order can contain items from only one restaurant.")
    restaurant = products[0].restaurant
    if not restaurant.is_open or any(not product.is_available for product in products):
        raise HTTPException(status_code=409, detail="The restaurant or one of your selected food items is unavailable.")

    subtotal = money(sum((item.product.price * item.quantity for item in cart.items), Decimal("0")))
    if subtotal < restaurant.minimum_order:
        raise HTTPException(status_code=409, detail="Your order does not meet the restaurant minimum order.")
    discount = Decimal("0.00")
    coupon = None
    coupon_code = payload.coupon_code or (cart.coupon.code if cart.coupon else None)
    if coupon_code:
        coupon = db.query(Coupon).filter(Coupon.code == coupon_code.strip().upper()).one_or_none()
        now = datetime.now(timezone.utc)
        expiry = coupon.expires_at if coupon else None
        if expiry and expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone.utc)
        if coupon is None or not coupon.is_active or (expiry and expiry <= now):
            raise HTTPException(status_code=422, detail="The coupon is invalid or expired.")
        if subtotal < coupon.minimum_order:
            raise HTTPException(status_code=422, detail="Your cart does not meet the coupon minimum order.")
        if coupon.discount_type == "percent":
            if coupon.discount_value > 100:
                raise HTTPException(status_code=409, detail="This coupon has invalid discount settings.")
            discount = money(subtotal * coupon.discount_value / Decimal("100"))
        elif coupon.discount_type == "amount":
            discount = min(subtotal, coupon.discount_value)
        else:
            raise HTTPException(status_code=409, detail="This coupon has an unsupported discount type.")

    tax = money((subtotal - discount) * Decimal(str(settings.tax_rate)))
    delivery_fee = (
        money(Decimal(str(settings.delivery_fee)))
        if subtotal < Decimal(str(settings.free_delivery_threshold))
        else Decimal("0.00")
    )
    total = money(subtotal - discount + tax + delivery_fee)
    order = Order(
        order_number=f"FD{secrets.token_hex(7).upper()}",
        user_id=user.id,
        restaurant_id=restaurant.id,
        address_id=address.id,
        coupon_id=coupon.id if coupon else None,
        status="placed",
        subtotal=subtotal,
        tax=tax,
        delivery_fee=delivery_fee,
        discount=discount,
        total=total,
        delivery_instructions=payload.delivery_instructions,
    )
    order.items = [
        OrderItem(
            product_id=item.product.id,
            product_name=item.product.name,
            unit_price=item.product.price,
            quantity=item.quantity,
        )
        for item in cart.items
    ]
    order.payment = Payment(
        provider=payload.payment_method,
        status="pending",
        amount=total,
    )
    order.delivery = Delivery(status="unassigned")
    record_status(order, "placed", user.id)
    db.add(order)
    db.query(CartItem).filter(CartItem.cart_id == cart.id).delete()
    cart.coupon = None
    db.commit()
    db.refresh(order)
    return order_read(order)


@router.get("", response_model=list[OrderRead])
def list_orders(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = load_order_query(db)
    if user.role.name == "admin":
        pass
    elif user.role.name == "restaurant_owner":
        query = query.join(Restaurant).filter(Restaurant.owner_id == user.id)
    else:
        query = query.filter(Order.user_id == user.id)
    return [order_read(order) for order in query.order_by(Order.created_at.desc()).limit(100).all()]


@router.get("/{order_id}", response_model=OrderRead)
def get_order(order_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    order = load_order_query(db).filter(Order.id == order_id).one_or_none()
    if order is None:
        raise HTTPException(status_code=404, detail="Order was not found.")
    permitted = user.role.name == "admin" or order.user_id == user.id
    if user.role.name == "restaurant_owner":
        permitted = order.restaurant.owner_id == user.id
    if not permitted:
        raise HTTPException(status_code=404, detail="Order was not found.")
    return order_read(order)


@router.post("/{order_id}/cancel", response_model=OrderRead)
def cancel_order(
    order_id: int,
    payload: CancelOrderInput | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = load_order_query(db).filter(Order.id == order_id, Order.user_id == user.id).with_for_update().one_or_none()
    if order is None:
        raise HTTPException(status_code=404, detail="Order was not found.")
    if order.status not in {"placed", "confirmed"}:
        raise HTTPException(status_code=409, detail="This order can no longer be cancelled.")
    if order.payment and order.payment.status == "captured":
        raise HTTPException(status_code=409, detail="A paid order requires an administrator-approved refund.")
    record_status(order, "cancelled", user.id, payload.reason if payload else None)
    order.cancelled_at = datetime.now(timezone.utc)
    order.cancellation_reason = payload.reason if payload else None
    if order.delivery:
        order.delivery.status = "cancelled"
    db.commit()
    db.refresh(order)
    return order_read(order)


@router.patch("/{order_id}/status", response_model=OrderRead)
def change_order_status(
    order_id: int,
    next_status: str,
    user: User = Depends(require_roles("admin", "restaurant_owner")),
    db: Session = Depends(get_db),
):
    order = load_order_query(db).filter(Order.id == order_id).with_for_update().one_or_none()
    if order is None:
        raise HTTPException(status_code=404, detail="Order was not found.")
    if user.role.name == "restaurant_owner" and order.restaurant.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Order was not found.")
    transitions = {
        "placed": {"confirmed", "rejected"},
        "confirmed": {"preparing", "rejected"},
        "preparing": {"ready_for_pickup"},
    }
    if next_status not in transitions.get(order.status, set()):
        raise HTTPException(status_code=409, detail="That order status transition is not allowed.")
    record_status(order, next_status, user.id)
    db.commit()
    db.refresh(order)
    return order_read(order)


@router.get("/{order_id}/invoice", response_class=Response)
def get_invoice(order_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    order = load_order_query(db).options(joinedload(Order.restaurant), joinedload(Order.address))
    order = order.filter(Order.id == order_id).one_or_none()
    if order is None or (user.role.name != "admin" and order.user_id != user.id):
        raise HTTPException(status_code=404, detail="Order was not found.")
    rows = "".join(
        f"<tr><td>{html.escape(item.product_name)}</td><td>{item.quantity}</td>"
        f"<td>{item.unit_price:.2f}</td><td>{item.unit_price * item.quantity:.2f}</td></tr>"
        for item in order.items
    )
    document = (
        "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><title>Foodie invoice</title>"
        "<style>body{font:16px sans-serif;max-width:760px;margin:3rem auto}table{width:100%;border-collapse:collapse}"
        "th,td{text-align:left;padding:.6rem;border-bottom:1px solid #ddd}.total{text-align:right}</style>"
        f"<h1>Foodie invoice</h1><p>Order {html.escape(order.order_number)}</p>"
        f"<p>{html.escape(order.restaurant.name)} · {html.escape(order.address.address_line)}, "
        f"{html.escape(order.address.city)}</p><table><thead><tr><th>Item</th><th>Qty</th>"
        f"<th>Price</th><th>Amount</th></tr></thead><tbody>{rows}</tbody></table>"
        f"<p class=\"total\">Subtotal: ₹{order.subtotal:.2f}<br>Tax: ₹{order.tax:.2f}"
        f"<br>Delivery: ₹{order.delivery_fee:.2f}<br>Discount: ₹{order.discount:.2f}"
        f"<br><strong>Total: ₹{order.total:.2f}</strong></p></html>"
    )
    return Response(
        content=document,
        media_type="text/html; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="foodie-{order.order_number}.html"'},
    )

