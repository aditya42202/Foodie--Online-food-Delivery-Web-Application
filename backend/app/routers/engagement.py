from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Notification, Order, OrderItem, Product, Review, User
from app.schemas.api import ReviewInput
from app.security import get_current_user, require_roles

router = APIRouter(tags=["engagement"])


@router.get("/notifications")
def list_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Notification).filter(Notification.user_id == user.id).order_by(
        Notification.created_at.desc()
    ).limit(100).all()
    return [{
        "id": row.id,
        "title": row.title,
        "message": row.message,
        "is_read": row.is_read,
        "created_at": row.created_at,
    } for row in rows]


@router.post("/notifications/read")
def mark_notifications_read(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    updated = db.query(Notification).filter(
        Notification.user_id == user.id,
        Notification.is_read.is_(False),
    ).update({Notification.is_read: True})
    db.commit()
    return {"updated": updated}


@router.get("/products/{product_id}/reviews")
def list_product_reviews(product_id: int, db: Session = Depends(get_db)):
    reviews = db.query(Review, User.full_name).join(User, User.id == Review.user_id).filter(
        Review.product_id == product_id
    ).order_by(Review.created_at.desc()).limit(100).all()
    return [{
        "id": row.id,
        "rating": row.rating,
        "comment": row.comment,
        "created_at": row.created_at,
        "customer_name": customer_name,
    } for row, customer_name in reviews]


@router.get("/reviews/mine")
def my_reviews(user: User = Depends(require_roles("customer")), db: Session = Depends(get_db)):
    rows = db.query(Review, Product.name).join(Product, Product.id == Review.product_id).filter(
        Review.user_id == user.id
    ).order_by(Review.created_at.desc()).limit(500).all()
    return [{
        "id": review.id,
        "product_id": review.product_id,
        "product_name": product_name,
        "rating": review.rating,
        "comment": review.comment,
        "created_at": review.created_at,
    } for review, product_name in rows]


@router.post("/products/{product_id}/reviews", status_code=status.HTTP_201_CREATED)
def create_review(
    product_id: int,
    payload: ReviewInput,
    user: User = Depends(require_roles("customer")),
    db: Session = Depends(get_db),
):
    eligible = db.query(OrderItem.id).join(Order).filter(
        Order.user_id == user.id,
        Order.status == "delivered",
        OrderItem.product_id == product_id,
    ).first()
    if not eligible:
        raise HTTPException(status_code=403, detail="A review is available only after this food item was delivered to you.")
    review = Review(user_id=user.id, product_id=product_id, **payload.model_dump())
    db.add(review)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="You have already reviewed this food item.") from None
    db.refresh(review)
    return {"id": review.id, "rating": review.rating, "comment": review.comment, "created_at": review.created_at}


@router.get("/admin/reviews")
def admin_reviews(
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    rows = db.query(Review).order_by(Review.created_at.desc()).limit(500).all()
    return [{
        "id": row.id,
        "user_id": row.user_id,
        "product_id": row.product_id,
        "rating": row.rating,
        "comment": row.comment,
        "created_at": row.created_at,
    } for row in rows]


@router.delete("/admin/reviews/{review_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_review(
    review_id: int,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    review = db.get(Review, review_id)
    if review is None:
        raise HTTPException(status_code=404, detail="Review was not found.")
    db.delete(review)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

