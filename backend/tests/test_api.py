import os

os.environ.setdefault("DATABASE_URL", "postgresql+psycopg://test:test@localhost:5432/foodie_test")
os.environ.setdefault("JWT_SECRET_KEY", "test-only-signing-key-that-is-not-used-outside-tests")
os.environ.setdefault(
    "CORS_ORIGINS",
    "http://testserver,https://foodie-online-food-delivery-web-app.vercel.app",
)

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from decimal import Decimal

from app.database import Base, get_db
from app.main import app
from app.models import Address, Cart, CartItem, Product, Restaurant, User
from app import models  # noqa: F401


engine = create_engine(
    "sqlite+pysqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def override_get_db():
    with TestSession() as session:
        yield session


app.dependency_overrides[get_db] = override_get_db


def setup_function():
    Base.metadata.create_all(bind=engine)


def teardown_function():
    Base.metadata.drop_all(bind=engine)


def test_production_frontend_origin_is_allowed_by_cors():
    origin = "https://foodie-online-food-delivery-web-app.vercel.app"
    with TestClient(app) as client:
        response = client.options(
            "/api/v1/auth/refresh",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
        )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin
    assert response.headers["access-control-allow-credentials"] == "true"


def test_registration_login_refresh_and_logout():
    with TestClient(app) as client:
        response = client.post("/api/v1/auth/register", json={
            "email": "customer@foodie-test.example.com",
            "full_name": "Test Customer",
            "password": "a-strong-test-password",
        })
        assert response.status_code == 201, response.text
        token = response.json()["access_token"]
        assert response.json()["user"]["role"] == "customer"
        assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 200

        login = client.post("/api/v1/auth/login", json={
            "email": "customer@foodie-test.example.com",
            "password": "a-strong-test-password",
        })
        assert login.status_code == 200
        assert login.json()["access_token"]

        refresh = client.post("/api/v1/auth/refresh")
        assert refresh.status_code == 200
        assert refresh.json()["access_token"]
        assert client.post("/api/v1/auth/logout").status_code == 204
        assert client.post("/api/v1/auth/refresh").status_code == 401


def test_role_guard_and_empty_catalog():
    with TestClient(app) as client:
        registration = client.post("/api/v1/auth/register", json={
            "email": "customer@foodie-test.example.com",
            "full_name": "Test Customer",
            "password": "a-strong-test-password",
        })
        assert registration.status_code == 201, registration.text
        token = registration.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        assert client.get("/api/v1/admin/dashboard", headers=headers).status_code == 403
        assert client.get("/api/v1/products").json() == []
        assert client.get("/api/v1/restaurants").json() == []


def test_order_response_cancellation_and_invoice():
    with TestClient(app) as client:
        registration = client.post("/api/v1/auth/register", json={
            "email": "order-customer@foodie-test.example.com",
            "full_name": "Order Customer",
            "password": "a-strong-test-password",
        })
        assert registration.status_code == 201, registration.text
        headers = {"Authorization": f"Bearer {registration.json()['access_token']}"}

        with TestSession() as session:
            user = session.query(User).filter_by(email="order-customer@foodie-test.example.com").one()
            address = Address(
                user_id=user.id,
                label="Home",
                recipient_name="Order Customer",
                phone="1234567890",
                address_line="1 Test Road",
                city="Test City",
                postal_code="12345",
            )
            restaurant = Restaurant(
                owner_id=user.id,
                name="Test Restaurant",
                address="2 Test Road",
                city="Test City",
            )
            session.add_all([address, restaurant])
            session.flush()
            product = Product(
                restaurant_id=restaurant.id,
                name="Test Dish",
                price=Decimal("100.00"),
                is_available=True,
            )
            cart = Cart(user_id=user.id)
            session.add_all([product, cart])
            session.flush()
            session.add(CartItem(cart_id=cart.id, product_id=product.id, quantity=1))
            session.commit()
            address_id = address.id

        created = client.post("/api/v1/orders", headers=headers, json={
            "address_id": address_id,
            "payment_method": "cash_on_delivery",
        })
        assert created.status_code == 201, created.text
        order = created.json()
        assert order["restaurant_id"] > 0
        assert order["payment_method"] == "cash_on_delivery"
        assert order["payment_status"] == "pending"
        assert order["items"][0]["unit_price"] == "100.00"

        invoice = client.get(f"/api/v1/orders/{order['id']}/invoice", headers=headers)
        assert invoice.status_code == 200
        assert "text/html" in invoice.headers["content-type"]
        assert order["order_number"] in invoice.text

        cancelled = client.post(
            f"/api/v1/orders/{order['id']}/cancel",
            headers=headers,
            json={"reason": "Changed my mind"},
        )
        assert cancelled.status_code == 200
        assert cancelled.json()["status"] == "cancelled"
        assert cancelled.json()["cancellation_reason"] == "Changed my mind"

