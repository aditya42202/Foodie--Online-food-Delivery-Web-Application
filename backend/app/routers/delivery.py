from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, not_
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.database import get_db
from app.models import Delivery, DeliveryPartner, DeliveryRejection, Order, User
from app.security import require_roles
from app.services.order_lifecycle import record_status

router = APIRouter(prefix="/delivery", tags=["delivery"])


def partner_for_user(db: Session, user_id: int) -> DeliveryPartner:
    partner = db.query(DeliveryPartner).filter(DeliveryPartner.user_id == user_id).one_or_none()
    if partner is None:
        raise HTTPException(status_code=409, detail="A delivery partner profile has not been provisioned for this account.")
    return partner


@router.patch("/availability")
def set_availability(
    is_online: bool,
    user: User = Depends(require_roles("delivery_partner")),
    db: Session = Depends(get_db),
):
    partner = partner_for_user(db, user.id)
    partner.is_online = is_online
    db.commit()
    return {"is_online": partner.is_online}


@router.get("/availability")
def get_availability(
    user: User = Depends(require_roles("delivery_partner")),
    db: Session = Depends(get_db),
):
    partner = partner_for_user(db, user.id)
    return {"is_online": partner.is_online}


@router.get("/available")
def available_deliveries(
    user: User = Depends(require_roles("delivery_partner")),
    db: Session = Depends(get_db),
):
    partner = partner_for_user(db, user.id)
    if not partner.is_online:
        return []
    rejected = db.query(DeliveryRejection.id).filter(
        DeliveryRejection.delivery_id == Delivery.id,
        DeliveryRejection.partner_id == partner.id,
    ).exists()
    rows = (
        db.query(Delivery)
        .options(joinedload(Delivery.order).joinedload(Order.restaurant))
        .join(Order)
        .filter(
            Delivery.partner_id.is_(None),
            Delivery.status == "unassigned",
            Order.status == "ready_for_pickup",
            not_(rejected),
        )
        .order_by(Order.created_at)
        .limit(50)
        .all()
    )
    return [{
        "delivery_id": row.id,
        "order_id": row.order.id,
        "order_number": row.order.order_number,
        "restaurant": row.order.restaurant.name,
        "restaurant_address": row.order.restaurant.address,
        "status": row.order.status,
    } for row in rows]


@router.get("/assigned")
def assigned_deliveries(
    user: User = Depends(require_roles("delivery_partner")),
    db: Session = Depends(get_db),
):
    partner = partner_for_user(db, user.id)
    rows = (
        db.query(Delivery)
        .options(joinedload(Delivery.order).joinedload(Order.restaurant), joinedload(Delivery.order).joinedload(Order.address))
        .filter(Delivery.partner_id == partner.id)
        .order_by(Delivery.updated_at.desc())
        .limit(100)
        .all()
    )
    return [{
        "delivery_id": row.id,
        "order_id": row.order.id,
        "order_number": row.order.order_number,
        "status": row.status,
        "order_status": row.order.status,
        "restaurant": row.order.restaurant.name,
        "restaurant_address": row.order.restaurant.address,
        "delivery_address": row.order.address.address_line,
        "delivery_city": row.order.address.city,
    } for row in rows]


@router.post("/{order_id}/accept")
def accept_delivery(
    order_id: int,
    user: User = Depends(require_roles("delivery_partner")),
    db: Session = Depends(get_db),
):
    partner = partner_for_user(db, user.id)
    if not partner.is_online:
        raise HTTPException(status_code=409, detail="Go online before accepting a delivery.")
    delivery = db.query(Delivery).join(Order).filter(
        Order.id == order_id,
        Order.status == "ready_for_pickup",
    ).with_for_update().one_or_none()
    if delivery is None or delivery.partner_id is not None or delivery.status != "unassigned":
        raise HTTPException(status_code=409, detail="This delivery is no longer available.")
    rejected = db.query(DeliveryRejection.id).filter(
        DeliveryRejection.delivery_id == delivery.id,
        DeliveryRejection.partner_id == partner.id,
    ).first()
    if rejected:
        raise HTTPException(status_code=409, detail="You have already rejected this delivery.")
    delivery.partner_id = partner.id
    delivery.status = "accepted"
    delivery.accepted_at = datetime.now(timezone.utc)
    db.commit()
    return {"order_id": order_id, "status": delivery.status}


@router.post("/{order_id}/reject")
def reject_delivery(
    order_id: int,
    user: User = Depends(require_roles("delivery_partner")),
    db: Session = Depends(get_db),
):
    partner = partner_for_user(db, user.id)
    delivery = db.query(Delivery).join(Order).filter(
        Order.id == order_id,
        Order.status == "ready_for_pickup",
        Delivery.partner_id.is_(None),
    ).with_for_update().one_or_none()
    if delivery is None or delivery.status != "unassigned":
        raise HTTPException(status_code=409, detail="This delivery is no longer available.")
    already_rejected = db.query(DeliveryRejection.id).filter(
        DeliveryRejection.delivery_id == delivery.id,
        DeliveryRejection.partner_id == partner.id,
    ).first()
    if not already_rejected:
        db.add(DeliveryRejection(delivery_id=delivery.id, partner_id=partner.id))
        db.commit()
    return {"order_id": order_id, "status": "rejected"}


@router.post("/{order_id}/release")
def release_delivery(
    order_id: int,
    user: User = Depends(require_roles("delivery_partner")),
    db: Session = Depends(get_db),
):
    partner = partner_for_user(db, user.id)
    delivery = db.query(Delivery).join(Order).filter(
        Delivery.partner_id == partner.id,
        Order.id == order_id,
        Order.status == "ready_for_pickup",
        Delivery.status == "accepted",
    ).with_for_update().one_or_none()
    if delivery is None:
        raise HTTPException(status_code=409, detail="Only an accepted, not-yet-picked-up delivery can be released.")
    delivery.partner_id = None
    delivery.status = "unassigned"
    delivery.accepted_at = None
    db.commit()
    return {"order_id": order_id, "status": delivery.status}


@router.patch("/{order_id}/status")
def update_delivery_status(
    order_id: int,
    next_status: str,
    user: User = Depends(require_roles("delivery_partner")),
    db: Session = Depends(get_db),
):
    partner = partner_for_user(db, user.id)
    delivery = db.query(Delivery).options(joinedload(Delivery.order)).filter(
        Delivery.partner_id == partner.id,
        Delivery.order.has(Order.id == order_id),
    ).with_for_update().one_or_none()
    if delivery is None:
        raise HTTPException(status_code=404, detail="Assigned delivery was not found.")
    transitions = {
        "accepted": "picked_up",
        "picked_up": "out_for_delivery",
        "out_for_delivery": "delivered",
    }
    expected_next = transitions.get(delivery.status)
    if expected_next != next_status:
        raise HTTPException(status_code=409, detail="That delivery status transition is not allowed.")
    now = datetime.now(timezone.utc)
    delivery.status = next_status
    record_status(delivery.order, next_status, user.id)
    if next_status == "picked_up":
        delivery.picked_up_at = now
    if next_status == "delivered":
        delivery.delivered_at = now
    db.commit()
    return {"order_id": order_id, "status": delivery.status}


@router.get("/history")
def delivery_history(
    user: User = Depends(require_roles("delivery_partner")),
    db: Session = Depends(get_db),
):
    partner = partner_for_user(db, user.id)
    rows = db.query(Delivery).options(joinedload(Delivery.order)).filter(
        Delivery.partner_id == partner.id,
        Delivery.status == "delivered",
    ).order_by(Delivery.delivered_at.desc()).limit(100).all()
    return [{
        "order_id": row.order.id,
        "order_number": row.order.order_number,
        "delivered_at": row.delivered_at,
        "order_total": row.order.total,
    } for row in rows]


@router.get("/earnings")
def delivery_earnings(
    user: User = Depends(require_roles("delivery_partner")),
    db: Session = Depends(get_db),
):
    partner = partner_for_user(db, user.id)
    delivered = db.query(Delivery).filter(
        Delivery.partner_id == partner.id,
        Delivery.status == "delivered",
    )
    delivery_count = delivered.count()
    delivered_fees = db.query(func.coalesce(func.sum(Order.delivery_fee), 0)).join(
        Delivery, Delivery.order_id == Order.id
    ).filter(
        Delivery.partner_id == partner.id,
        Delivery.status == "delivered",
    ).scalar()
    gross_fees = Decimal(delivered_fees)
    return {
        "completed_deliveries": delivery_count,
        "gross_delivery_fees": gross_fees,
        "partner_share_rate": settings.delivery_partner_share,
        "estimated_earnings": gross_fees * Decimal(str(settings.delivery_partner_share)),
    }

