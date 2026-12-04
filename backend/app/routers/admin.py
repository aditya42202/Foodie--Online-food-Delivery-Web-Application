from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Coupon, DeliveryPartner, Order, Payment, Product, Restaurant, Role, User
from app.schemas.api import CouponInput, UserRoleUpdate
from app.security import require_roles

router = APIRouter(prefix="/admin", tags=["administration"])


@router.get("/dashboard")
def dashboard(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    customers = db.query(User.id).join(Role).filter(Role.name == "customer").count()
    revenue = db.query(func.coalesce(func.sum(Payment.amount), 0)).filter(Payment.status == "captured").scalar()
    return {
        "customers": customers,
        "restaurants": db.query(Restaurant.id).count(),
        "products": db.query(Product.id).count(),
        "orders": db.query(Order.id).count(),
        "revenue": Decimal(revenue),
    }


@router.get("/users")
def list_users(
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    rows = db.query(User).options(joinedload(User.role)).order_by(User.created_at.desc()).limit(500).all()
    return [{
        "id": row.id,
        "email": row.email,
        "full_name": row.full_name,
        "phone": row.phone,
        "role": row.role.name,
        "is_active": row.is_active,
        "created_at": row.created_at,
    } for row in rows]


@router.patch("/users/{user_id}/role")
def change_user_role(
    user_id: int,
    payload: UserRoleUpdate,
    actor: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    target = db.query(User).options(joinedload(User.role)).filter(User.id == user_id).one_or_none()
    if target is None:
        raise HTTPException(status_code=404, detail="User was not found.")
    if target.id == actor.id and payload.role != "admin":
        raise HTTPException(status_code=409, detail="An administrator cannot remove their own administrator role.")
    role = db.query(Role).filter(Role.name == payload.role).one_or_none()
    if role is None:
        role = Role(name=payload.role)
        db.add(role)
        db.flush()
    target.role = role
    if payload.role == "delivery_partner":
        partner = db.query(DeliveryPartner).filter(DeliveryPartner.user_id == target.id).one_or_none()
        if partner is None:
            db.add(DeliveryPartner(user_id=target.id))
    else:
        partner = db.query(DeliveryPartner).filter(DeliveryPartner.user_id == target.id).one_or_none()
        if partner is not None:
            db.delete(partner)
    db.commit()
    return {"id": target.id, "role": role.name}


@router.patch("/users/{user_id}/active")
def set_user_active(
    user_id: int,
    is_active: bool,
    actor: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(status_code=404, detail="User was not found.")
    if target.id == actor.id and not is_active:
        raise HTTPException(status_code=409, detail="An administrator cannot deactivate their own account.")
    target.is_active = is_active
    db.commit()
    return {"id": target.id, "is_active": target.is_active}


@router.get("/restaurants")
def list_admin_restaurants(
    actor: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    restaurants = db.query(Restaurant).order_by(Restaurant.name).all()
    return [{
        "id": restaurant.id,
        "name": restaurant.name,
        "owner_id": restaurant.owner_id,
        "city": restaurant.city,
        "is_open": restaurant.is_open,
    } for restaurant in restaurants]


@router.patch("/restaurants/{restaurant_id}/availability")
def restaurant_availability(
    restaurant_id: int,
    is_open: bool,
    actor: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    restaurant = db.get(Restaurant, restaurant_id)
    if restaurant is None:
        raise HTTPException(status_code=404, detail="Restaurant was not found.")
    restaurant.is_open = is_open
    db.commit()
    return {"id": restaurant.id, "is_open": restaurant.is_open}


@router.get("/coupons")
def list_coupons(actor: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    coupons = db.query(Coupon).order_by(Coupon.code).all()
    return coupons


@router.post("/coupons", status_code=status.HTTP_201_CREATED)
def create_coupon(
    payload: CouponInput,
    actor: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    if db.query(Coupon.id).filter(Coupon.code == payload.code).first():
        raise HTTPException(status_code=409, detail="That coupon code already exists.")
    coupon = Coupon(**payload.model_dump())
    db.add(coupon)
    db.commit()
    db.refresh(coupon)
    return coupon


@router.put("/coupons/{coupon_id}")
def update_coupon(
    coupon_id: int,
    payload: CouponInput,
    actor: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    coupon = db.get(Coupon, coupon_id)
    if coupon is None:
        raise HTTPException(status_code=404, detail="Coupon was not found.")
    duplicate = db.query(Coupon.id).filter(Coupon.code == payload.code, Coupon.id != coupon.id).first()
    if duplicate:
        raise HTTPException(status_code=409, detail="That coupon code already exists.")
    for key, value in payload.model_dump().items():
        setattr(coupon, key, value)
    db.commit()
    db.refresh(coupon)
    return coupon


@router.delete("/coupons/{coupon_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_coupon(
    coupon_id: int,
    actor: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    coupon = db.get(Coupon, coupon_id)
    if coupon is None:
        raise HTTPException(status_code=404, detail="Coupon was not found.")
    db.delete(coupon)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="This coupon is referenced by an existing order.") from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)

