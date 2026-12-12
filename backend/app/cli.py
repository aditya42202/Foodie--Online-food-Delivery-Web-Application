from getpass import getpass
import json
from decimal import Decimal
from pathlib import Path

from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import (
    FoodCategory,
    Product,
    ProductImage,
    Restaurant,
    RestaurantCategory,
    Role,
    User,
)
from app.security import hash_password


def create_admin() -> None:
    email = input("Administrator email: ").strip().lower()
    full_name = input("Administrator name: ").strip()
    password = getpass("Password (minimum 12 characters): ")
    confirmation = getpass("Confirm password: ")
    if len(password) < 12:
        raise SystemExit("Password must contain at least 12 characters.")
    if password != confirmation:
        raise SystemExit("Passwords do not match.")
    if not email or not full_name:
        raise SystemExit("Email and name are required.")

    with SessionLocal() as db:
        if db.query(User.id).filter(User.email == email).first():
            raise SystemExit("That email already has an account.")
        role = db.query(Role).filter(Role.name == "admin").one_or_none()
        if role is None:
            role = Role(name="admin")
            db.add(role)
            db.flush()
        db.add(User(
            role=role,
            email=email,
            full_name=full_name,
            password_hash=hash_password(password),
        ))
        db.commit()
    print("Administrator account created.")


def seed_catalog() -> None:
    catalog_path = Path(__file__).resolve().parents[2] / "frontend" / "product.json"
    if not catalog_path.exists():
        raise SystemExit(f"Catalog file not found: {catalog_path}")

    items = json.loads(catalog_path.read_text(encoding="utf-8"))
    if not isinstance(items, list):
        raise SystemExit("Catalog JSON must contain a list.")

    with SessionLocal() as db:
        for role_name in ("customer", "restaurant_owner", "admin", "delivery_partner"):
            if db.query(Role).filter(Role.name == role_name).one_or_none() is None:
                db.add(Role(name=role_name))
        db.flush()

        owner_role = db.query(Role).filter(Role.name == "restaurant_owner").one()
        owner = db.query(User).filter(User.email == "owner@foodie.local").one_or_none()
        if owner is None:
            owner = User(
                role=owner_role,
                email="owner@foodie.local",
                full_name="Foodie Restaurant Owner",
                password_hash=hash_password("Owner-password-123"),
            )
            db.add(owner)
            db.flush()

        restaurant_category = db.query(RestaurantCategory).filter(
            RestaurantCategory.name == "Multi Cuisine"
        ).one_or_none()
        if restaurant_category is None:
            restaurant_category = RestaurantCategory(name="Multi Cuisine")
            db.add(restaurant_category)
            db.flush()

        restaurant = db.query(Restaurant).filter(Restaurant.name == "Foodie Kitchen").one_or_none()
        if restaurant is None:
            restaurant = Restaurant(
                owner_id=owner.id,
                category_id=restaurant_category.id,
                name="Foodie Kitchen",
                description="Fresh local favourites across Indian, Chinese and continental cuisines.",
                phone="1234567890",
                address="Foodie Kitchen, Main Road",
                city="Bengaluru",
                is_open=True,
                minimum_order=Decimal("199.00"),
            )
            db.add(restaurant)
            db.flush()

        category_map = {}
        for item in items:
            category_name = item["category"]
            if category_name not in category_map:
                category = db.query(FoodCategory).filter(
                    FoodCategory.restaurant_id == restaurant.id,
                    FoodCategory.name == category_name,
                ).one_or_none()
                if category is None:
                    category = FoodCategory(restaurant_id=restaurant.id, name=category_name)
                    db.add(category)
                    db.flush()
                category_map[category_name] = category

            product = db.query(Product).filter(Product.id == item["id"]).one_or_none()
            if product is None:
                product = Product(
                    id=item["id"],
                    restaurant_id=restaurant.id,
                    category_id=category_map[category_name].id,
                    name=item["name"],
                    description=item.get("description"),
                    price=Decimal(str(item["price"])),
                    dietary_type="vegetarian" if item.get("vegetarian") else "non_vegetarian",
                    is_available=True,
                )
                db.add(product)
                db.flush()
            else:
                product.restaurant_id = restaurant.id
                product.category_id = category_map[category_name].id
                product.name = item["name"]
                product.description = item.get("description")
                product.price = Decimal(str(item["price"]))
                product.dietary_type = "vegetarian" if item.get("vegetarian") else "non_vegetarian"
                product.is_available = True

            if not product.images:
                gallery = item.get("gallery") or [item["image"]]
                for index, image_url in enumerate(gallery):
                    db.add(ProductImage(
                        product_id=product.id,
                        image_url=image_url,
                        alt_text=item["name"],
                        is_primary=index == 0,
                    ))

        db.commit()
    print(f"Catalog seeded: {len(items)} dishes.")


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Foodie backend administration commands.")
    parser.add_argument("command", choices=["create-admin", "seed-catalog"])
    args = parser.parse_args()
    if args.command == "create-admin":
        create_admin()
    elif args.command == "seed-catalog":
        seed_catalog()

