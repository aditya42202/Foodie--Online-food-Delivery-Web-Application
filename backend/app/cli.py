from getpass import getpass

from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import Role, User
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


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Foodie backend administration commands.")
    parser.add_argument("command", choices=["create-admin"])
    args = parser.parse_args()
    if args.command == "create-admin":
        create_admin()

