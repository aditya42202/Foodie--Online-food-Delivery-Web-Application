from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.database import get_db
from app.models import Cart, CartItem, Coupon, Product, User, Wishlist, WishlistItem
from app.schemas.api import CartItemInput, CartRead, CouponApplyInput, WishlistItemInput, WishlistRead
from app.security import get_current_user

router = APIRouter(tags=["shopping"])
CENT = Decimal("0.01")


def money(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def user_cart(db: Session, user_id: int) -> Cart:
    cart = db.query(Cart).options(joinedload(Cart.items).joinedload(CartItem.product).joinedload(Product.images))
    result = cart.filter(Cart.user_id == user_id).one_or_none()
    if result is None:
        result = Cart(user_id=user_id)
        db.add(result)
        db.commit()
        result = cart.filter(Cart.user_id == user_id).one()
    return result


def cart_response(cart: Cart) -> CartRead:
    lines = []
    subtotal = Decimal("0")
    for item in cart.items:
        price = item.product.price
        line_total = money(price * item.quantity)
        subtotal += line_total
        primary_image = next((image.image_url for image in item.product.images if image.is_primary), None)
        lines.append({
            "product_id": item.product_id,
            "restaurant_id": item.product.restaurant_id,
            "category_id": item.product.category_id,
            "name": item.product.name,
            "image_url": primary_image,
            "unit_price": price,
            "quantity": item.quantity,
            "line_total": line_total,
        })
    subtotal = money(subtotal)
    discount = Decimal("0.00")
    if cart.coupon and cart.coupon.is_active and subtotal >= cart.coupon.minimum_order:
        if cart.coupon.discount_type == "percent" and cart.coupon.discount_value <= 100:
            discount = money(subtotal * cart.coupon.discount_value / Decimal("100"))
        elif cart.coupon.discount_type == "amount":
            discount = min(subtotal, cart.coupon.discount_value)
    tax = money((subtotal - discount) * Decimal(str(settings.tax_rate)))
    threshold = money(Decimal(str(settings.free_delivery_threshold)))
    minimum_order = cart.items[0].product.restaurant.minimum_order if cart.items else Decimal("0.00")
    delivery = money(Decimal(str(settings.delivery_fee))) if lines and subtotal < threshold else Decimal("0.00")
    return CartRead(
        items=lines,
        subtotal=subtotal,
        tax=tax,
        delivery_fee=delivery,
        coupon_code=cart.coupon.code if cart.coupon else None,
        discount=discount,
        minimum_order=minimum_order,
        free_delivery_threshold=threshold,
        total=money(subtotal - discount + tax + delivery),
    )


def user_wishlist(db: Session, user_id: int) -> Wishlist:
    wishlist = db.query(Wishlist).filter(Wishlist.user_id == user_id).one_or_none()
    if wishlist is None:
        wishlist = Wishlist(user_id=user_id)
        db.add(wishlist)
        db.commit()
        db.refresh(wishlist)
    return wishlist


@router.get("/cart", response_model=CartRead)
def get_cart(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return cart_response(user_cart(db, user.id))


@router.post("/cart/items", response_model=CartRead)
def add_cart_item(
    payload: CartItemInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).options(joinedload(Product.restaurant)).filter(Product.id == payload.product_id).one_or_none()
    if product is None or not product.is_available or not product.restaurant.is_open:
        raise HTTPException(status_code=409, detail="This food item is not currently available.")
    cart = user_cart(db, user.id)
    restaurant_ids = {
        row.product.restaurant_id for row in cart.items
        if row.product_id != payload.product_id
    }
    if restaurant_ids and restaurant_ids != {product.restaurant_id}:
        raise HTTPException(status_code=409, detail="A cart can contain items from only one restaurant.")
    existing = next((row for row in cart.items if row.product_id == payload.product_id), None)
    if existing:
        existing.quantity += payload.quantity
        if existing.quantity > 99:
            raise HTTPException(status_code=422, detail="The maximum quantity per food item is 99.")
    else:
        db.add(CartItem(cart_id=cart.id, product_id=product.id, quantity=payload.quantity))
    db.commit()
    return cart_response(user_cart(db, user.id))


@router.put("/cart/items/{product_id}", response_model=CartRead)
def update_cart_item(
    product_id: int,
    payload: CartItemInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.product_id != product_id:
        raise HTTPException(status_code=422, detail="The product ID in the path and body must match.")
    cart = user_cart(db, user.id)
    item = next((row for row in cart.items if row.product_id == product_id), None)
    if item is None:
        raise HTTPException(status_code=404, detail="That food item is not in your cart.")
    if not item.product.is_available or not item.product.restaurant.is_open:
        raise HTTPException(status_code=409, detail="This food item is no longer available.")
    item.quantity = payload.quantity
    db.commit()
    return cart_response(user_cart(db, user.id))


@router.delete("/cart/items/{product_id}", response_model=CartRead)
def remove_cart_item(product_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cart = user_cart(db, user.id)
    item = next((row for row in cart.items if row.product_id == product_id), None)
    if item is None:
        raise HTTPException(status_code=404, detail="That food item is not in your cart.")
    db.delete(item)
    db.commit()
    return cart_response(user_cart(db, user.id))


@router.delete("/cart", status_code=status.HTTP_204_NO_CONTENT)
def clear_cart(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cart = user_cart(db, user.id)
    db.query(CartItem).filter(CartItem.cart_id == cart.id).delete()
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put("/cart/coupon", response_model=CartRead)
def apply_coupon(
    payload: CouponApplyInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cart = user_cart(db, user.id)
    coupon = db.query(Coupon).filter(Coupon.code == payload.code.upper()).one_or_none()
    now = datetime.now(timezone.utc)
    expiry = coupon.expires_at if coupon else None
    if expiry and expiry.tzinfo is None:
        expiry = expiry.replace(tzinfo=timezone.utc)
    if coupon is None or not coupon.is_active or (expiry and expiry <= now):
        raise HTTPException(status_code=422, detail="The coupon is invalid or expired.")
    subtotal = money(sum((item.product.price * item.quantity for item in cart.items), Decimal("0")))
    if subtotal < coupon.minimum_order:
        raise HTTPException(status_code=422, detail="Your cart does not meet the coupon minimum order.")
    if coupon.discount_type == "percent" and coupon.discount_value > 100:
        raise HTTPException(status_code=409, detail="This coupon has invalid discount settings.")
    cart.coupon = coupon
    db.commit()
    return cart_response(user_cart(db, user.id))


@router.delete("/cart/coupon", response_model=CartRead)
def remove_coupon(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cart = user_cart(db, user.id)
    cart.coupon = None
    db.commit()
    return cart_response(user_cart(db, user.id))


@router.get("/wishlist", response_model=WishlistRead)
def get_wishlist(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    wishlist = user_wishlist(db, user.id)
    return WishlistRead(product_ids=[item.product_id for item in wishlist.items])


@router.post("/wishlist/items", response_model=WishlistRead)
def add_wishlist_item(
    payload: WishlistItemInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if db.get(Product, payload.product_id) is None:
        raise HTTPException(status_code=404, detail="Food item was not found.")
    wishlist = user_wishlist(db, user.id)
    if not any(item.product_id == payload.product_id for item in wishlist.items):
        db.add(WishlistItem(wishlist_id=wishlist.id, product_id=payload.product_id))
        db.commit()
    db.refresh(wishlist)
    return WishlistRead(product_ids=[item.product_id for item in wishlist.items])


@router.delete("/wishlist/items/{product_id}", response_model=WishlistRead)
def remove_wishlist_item(
    product_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    wishlist = user_wishlist(db, user.id)
    db.query(WishlistItem).filter(
        WishlistItem.wishlist_id == wishlist.id,
        WishlistItem.product_id == product_id,
    ).delete()
    db.commit()
    db.refresh(wishlist)
    return WishlistRead(product_ids=[item.product_id for item in wishlist.items])

