import uuid
from decimal import Decimal
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.database import get_db
from app.models import Coupon, FoodCategory, Product, ProductImage, Restaurant, RestaurantCategory, User
from app.schemas.api import (
    ProductCreate,
    ProductRead,
    ProductUpdate,
    RestaurantCreate,
    RestaurantRead,
    RestaurantUpdate,
)
from app.security import get_current_user, require_roles

router = APIRouter(tags=["catalog"])
IMAGE_TYPES = {
    "image/jpeg": (".jpg", b"\xff\xd8\xff"),
    "image/png": (".png", b"\x89PNG\r\n\x1a\n"),
    "image/webp": (".webp", b"RIFF"),
}


@router.get("/coupons")
def list_active_coupons(db: Session = Depends(get_db)):
    rows = db.query(Coupon).filter(Coupon.is_active.is_(True)).order_by(Coupon.code).all()
    return [{
        "id": row.id,
        "code": row.code,
        "discount_type": row.discount_type,
        "discount_value": row.discount_value,
        "minimum_order": row.minimum_order,
        "expires_at": row.expires_at,
    } for row in rows]


def product_read(product: Product) -> ProductRead:
    return ProductRead(
        id=product.id,
        restaurant_id=product.restaurant_id,
        category_id=product.category_id,
        name=product.name,
        description=product.description,
        price=product.price,
        dietary_type=product.dietary_type,
        is_available=product.is_available,
        image_urls=[image.image_url for image in product.images],
        category_name=product.category.name if product.category else None,
    )


def owns_restaurant(user: User, restaurant: Restaurant) -> bool:
    return user.role.name == "admin" or restaurant.owner_id == user.id


@router.get("/restaurant-categories")
def list_restaurant_categories(db: Session = Depends(get_db)):
    return [{"id": row.id, "name": row.name} for row in db.query(RestaurantCategory).order_by(RestaurantCategory.name)]


@router.get("/restaurants", response_model=list[RestaurantRead])
def list_restaurants(
    q: str | None = Query(default=None, max_length=100),
    city: str | None = Query(default=None, max_length=100),
    category_id: int | None = Query(default=None, gt=0),
    is_open: bool | None = None,
    sort: str = Query(default="name", pattern="^(name|newest)$"),
    limit: int = Query(default=30, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    query = db.query(Restaurant)
    if q:
        query = query.filter(Restaurant.name.ilike(f"%{q.strip()}%"))
    if city:
        query = query.filter(Restaurant.city.ilike(f"%{city.strip()}%"))
    if category_id:
        query = query.filter(Restaurant.category_id == category_id)
    if is_open is not None:
        query = query.filter(Restaurant.is_open.is_(is_open))
    query = query.order_by(Restaurant.name if sort == "name" else Restaurant.created_at.desc())
    return query.offset(offset).limit(limit).all()


@router.get("/restaurants/{restaurant_id}", response_model=RestaurantRead)
def get_restaurant(restaurant_id: int, db: Session = Depends(get_db)):
    restaurant = db.get(Restaurant, restaurant_id)
    if restaurant is None:
        raise HTTPException(status_code=404, detail="Restaurant was not found.")
    return restaurant


@router.post("/restaurants", response_model=RestaurantRead, status_code=status.HTTP_201_CREATED)
def create_restaurant(
    payload: RestaurantCreate,
    user: User = Depends(require_roles("restaurant_owner", "admin")),
    db: Session = Depends(get_db),
):
    if payload.category_id and db.get(RestaurantCategory, payload.category_id) is None:
        raise HTTPException(status_code=404, detail="Restaurant category was not found.")
    restaurant = Restaurant(owner_id=user.id, **payload.model_dump())
    db.add(restaurant)
    db.commit()
    db.refresh(restaurant)
    return restaurant


@router.patch("/restaurants/{restaurant_id}", response_model=RestaurantRead)
def update_restaurant(
    restaurant_id: int,
    payload: RestaurantUpdate,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    restaurant = db.get(Restaurant, restaurant_id)
    if restaurant is None:
        raise HTTPException(status_code=404, detail="Restaurant was not found.")
    if payload.category_id and db.get(RestaurantCategory, payload.category_id) is None:
        raise HTTPException(status_code=404, detail="Restaurant category was not found.")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(restaurant, key, value)
    db.commit()
    db.refresh(restaurant)
    return restaurant


@router.delete("/restaurants/{restaurant_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_restaurant(
    restaurant_id: int,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    restaurant = db.get(Restaurant, restaurant_id)
    if restaurant is None:
        raise HTTPException(status_code=404, detail="Restaurant was not found.")
    db.delete(restaurant)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="This restaurant has existing orders and cannot be deleted.") from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/food-categories")
def list_food_categories(restaurant_id: int | None = Query(default=None, gt=0), db: Session = Depends(get_db)):
    query = db.query(FoodCategory)
    if restaurant_id:
        query = query.filter((FoodCategory.restaurant_id == restaurant_id) | (FoodCategory.restaurant_id.is_(None)))
    return [{"id": row.id, "name": row.name, "restaurant_id": row.restaurant_id}
            for row in query.order_by(FoodCategory.name)]


@router.post("/food-categories", status_code=status.HTTP_201_CREATED)
def create_food_category(
    name: str = Query(min_length=1, max_length=80),
    restaurant_id: int | None = Query(default=None, gt=0),
    user: User = Depends(require_roles("restaurant_owner", "admin")),
    db: Session = Depends(get_db),
):
    if restaurant_id:
        restaurant = db.get(Restaurant, restaurant_id)
        if restaurant is None or not owns_restaurant(user, restaurant):
            raise HTTPException(status_code=404, detail="Restaurant was not found.")
    category = FoodCategory(restaurant_id=restaurant_id, name=name.strip())
    db.add(category)
    db.commit()
    db.refresh(category)
    return {"id": category.id, "name": category.name, "restaurant_id": category.restaurant_id}


@router.get("/products", response_model=list[ProductRead])
def list_products(
    q: str | None = Query(default=None, max_length=100),
    restaurant_id: int | None = Query(default=None, gt=0),
    category_id: int | None = Query(default=None, gt=0),
    available: bool | None = None,
    minimum_price: Decimal | None = Query(default=None, ge=0),
    maximum_price: Decimal | None = Query(default=None, ge=0),
    sort: str = Query(default="name", pattern="^(name|price_asc|price_desc|newest)$"),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    query = db.query(Product).options(joinedload(Product.images))
    if q:
        query = query.filter(Product.name.ilike(f"%{q.strip()}%"))
    if restaurant_id:
        query = query.filter(Product.restaurant_id == restaurant_id)
    if category_id:
        query = query.filter(Product.category_id == category_id)
    if available is not None:
        query = query.filter(Product.is_available.is_(available))
    if minimum_price is not None:
        query = query.filter(Product.price >= minimum_price)
    if maximum_price is not None:
        query = query.filter(Product.price <= maximum_price)
    ordering = {
        "name": Product.name,
        "price_asc": Product.price,
        "price_desc": Product.price.desc(),
        "newest": Product.created_at.desc(),
    }[sort]
    return [product_read(product) for product in query.order_by(ordering).offset(offset).limit(limit).all()]


@router.get("/products/{product_id}", response_model=ProductRead)
def get_product(product_id: int, db: Session = Depends(get_db)):
    product = db.query(Product).options(joinedload(Product.images)).filter(Product.id == product_id).one_or_none()
    if product is None:
        raise HTTPException(status_code=404, detail="Food item was not found.")
    return product_read(product)


@router.post("/products", response_model=ProductRead, status_code=status.HTTP_201_CREATED)
def create_product(
    payload: ProductCreate,
    user: User = Depends(require_roles("restaurant_owner", "admin")),
    db: Session = Depends(get_db),
):
    restaurant = db.get(Restaurant, payload.restaurant_id)
    if restaurant is None or not owns_restaurant(user, restaurant):
        raise HTTPException(status_code=404, detail="Restaurant was not found.")
    if payload.category_id:
        category = db.get(FoodCategory, payload.category_id)
        if category is None or category.restaurant_id not in (None, restaurant.id):
            raise HTTPException(status_code=400, detail="Choose a food category available to this restaurant.")
    data = payload.model_dump(exclude={"image_urls"})
    product = Product(**data)
    product.images = [
        ProductImage(image_url=url, alt_text=product.name, is_primary=index == 0)
        for index, url in enumerate(payload.image_urls)
    ]
    db.add(product)
    db.commit()
    db.refresh(product)
    return product_read(product)


@router.patch("/products/{product_id}", response_model=ProductRead)
def update_product(
    product_id: int,
    payload: ProductUpdate,
    user: User = Depends(require_roles("restaurant_owner", "admin")),
    db: Session = Depends(get_db),
):
    product = db.query(Product).options(joinedload(Product.images)).filter(Product.id == product_id).one_or_none()
    if product is None or not owns_restaurant(user, product.restaurant):
        raise HTTPException(status_code=404, detail="Food item was not found.")
    changes = payload.model_dump(exclude_unset=True)
    image_urls = changes.pop("image_urls", None)
    if "category_id" in changes and changes["category_id"] is not None:
        category = db.get(FoodCategory, changes["category_id"])
        if category is None or category.restaurant_id not in (None, product.restaurant_id):
            raise HTTPException(status_code=400, detail="Choose a food category available to this restaurant.")
    for key, value in changes.items():
        setattr(product, key, value)
    if image_urls is not None:
        product.images.clear()
        product.images.extend(
            ProductImage(image_url=url, alt_text=product.name, is_primary=index == 0)
            for index, url in enumerate(image_urls)
        )
    db.commit()
    db.refresh(product)
    return product_read(product)


@router.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(
    product_id: int,
    user: User = Depends(require_roles("restaurant_owner", "admin")),
    db: Session = Depends(get_db),
):
    product = db.get(Product, product_id)
    if product is None or not owns_restaurant(user, product.restaurant):
        raise HTTPException(status_code=404, detail="Food item was not found.")
    db.delete(product)
    db.commit()


@router.post("/products/{product_id}/images", status_code=status.HTTP_201_CREATED)
async def upload_product_image(
    product_id: int,
    file: UploadFile = File(...),
    user: User = Depends(require_roles("restaurant_owner", "admin")),
    db: Session = Depends(get_db),
):
    product = db.get(Product, product_id)
    if product is None or not owns_restaurant(user, product.restaurant):
        raise HTTPException(status_code=404, detail="Food item was not found.")
    image_type = IMAGE_TYPES.get(file.content_type or "")
    if image_type is None:
        raise HTTPException(status_code=415, detail="Upload a JPEG, PNG, or WebP food image.")
    contents = await file.read(settings.max_upload_bytes + 1)
    if len(contents) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="The image exceeds the configured upload limit.")
    extension, signature = image_type
    if not contents.startswith(signature) or (file.content_type == "image/webp" and contents[8:12] != b"WEBP"):
        raise HTTPException(status_code=400, detail="The uploaded file does not match its declared image type.")
    directory = Path(settings.upload_directory) / "products"
    directory.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}{extension}"
    target = directory / filename
    with target.open("xb") as image_file:
        image_file.write(contents)
    image_url = f"/uploads/products/{filename}"
    if not product.images:
        db.add(ProductImage(product_id=product.id, image_url=image_url, alt_text=product.name, is_primary=True))
    else:
        db.add(ProductImage(product_id=product.id, image_url=image_url, alt_text=product.name, is_primary=False))
    db.commit()
    return {"image_url": image_url}

