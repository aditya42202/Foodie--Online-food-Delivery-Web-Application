from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Order, Product, Restaurant, User
from app.schemas.api import RestaurantRead, RestaurantUpdate
from app.security import require_roles

router = APIRouter(prefix="/owner", tags=["restaurant owner"])


@router.get("/restaurants", response_model=list[RestaurantRead])
def my_restaurants(user: User = Depends(require_roles("restaurant_owner")), db: Session = Depends(get_db)):
    return db.query(Restaurant).filter(Restaurant.owner_id == user.id).order_by(Restaurant.name).all()


@router.patch("/restaurants/{restaurant_id}", response_model=RestaurantRead)
def update_restaurant(
    restaurant_id: int,
    payload: RestaurantUpdate,
    user: User = Depends(require_roles("restaurant_owner")),
    db: Session = Depends(get_db),
):
    restaurant = db.query(Restaurant).filter(
        Restaurant.id == restaurant_id,
        Restaurant.owner_id == user.id,
    ).one_or_none()
    if restaurant is None:
        raise HTTPException(status_code=404, detail="Restaurant was not found.")
    changes = payload.model_dump(exclude_unset=True)
    if "category_id" in changes and changes["category_id"] is not None:
        from app.models import RestaurantCategory
        if db.get(RestaurantCategory, changes["category_id"]) is None:
            raise HTTPException(status_code=404, detail="Restaurant category was not found.")
    for key, value in changes.items():
        setattr(restaurant, key, value)
    db.commit()
    db.refresh(restaurant)
    return restaurant


@router.get("/dashboard")
def owner_dashboard(user: User = Depends(require_roles("restaurant_owner")), db: Session = Depends(get_db)):
    restaurants = db.query(Restaurant).filter(Restaurant.owner_id == user.id).all()
    restaurant_ids = [restaurant.id for restaurant in restaurants]
    if not restaurant_ids:
        return {
            "restaurants": [],
            "products": 0,
            "orders": 0,
            "open_orders": 0,
            "completed_sales": Decimal("0.00"),
        }
    return {
        "restaurants": restaurants,
        "products": db.query(Product.id).filter(Product.restaurant_id.in_(restaurant_ids)).count(),
        "orders": db.query(Order.id).filter(Order.restaurant_id.in_(restaurant_ids)).count(),
        "open_orders": db.query(Order.id).filter(
            Order.restaurant_id.in_(restaurant_ids),
            Order.status.in_(("placed", "confirmed", "preparing", "ready_for_pickup")),
        ).count(),
        "completed_sales": db.query(func.coalesce(func.sum(Order.total), 0)).filter(
            Order.restaurant_id.in_(restaurant_ids),
            Order.status == "delivered",
        ).scalar(),
    }


@router.get("/sales")
def sales_report(user: User = Depends(require_roles("restaurant_owner")), db: Session = Depends(get_db)):
    restaurant_ids = [
        row[0] for row in db.query(Restaurant.id).filter(Restaurant.owner_id == user.id).all()
    ]
    if not restaurant_ids:
        return {"completed_orders": 0, "sales": Decimal("0.00")}
    completed = db.query(Order).filter(
        Order.restaurant_id.in_(restaurant_ids),
        Order.status == "delivered",
    )
    return {
        "completed_orders": completed.count(),
        "sales": db.query(func.coalesce(func.sum(Order.total), 0)).filter(
            Order.restaurant_id.in_(restaurant_ids),
            Order.status == "delivered",
        ).scalar(),
    }

