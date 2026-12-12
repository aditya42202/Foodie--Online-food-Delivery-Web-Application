import os
from pathlib import Path

os.environ.setdefault("DATABASE_URL", "postgresql+psycopg://test:test@localhost:5432/foodie_test")
os.environ.setdefault("JWT_SECRET_KEY", "test-only-signing-key-that-is-not-used-outside-tests")
os.environ.setdefault(
    "CORS_ORIGINS",
    "http://testserver,https://foodie-online-food-delivery-web-app.vercel.app",
)

from fastapi.testclient import TestClient
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from decimal import Decimal

from app.database import Base, get_db
from app.config import Settings, settings
from app.main import app, fastapi_app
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


fastapi_app.dependency_overrides[get_db] = override_get_db


@fastapi_app.get("/__test__/unhandled-error")
def unhandled_test_error():
    raise RuntimeError("Test-only server error")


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


def test_render_postgres_urls_use_installed_psycopg_driver():
    for url in (
        "postgres://foodie:secret@db.example.com/foodie",
        "postgresql://foodie:secret@db.example.com/foodie",
    ):
        configured = Settings(
            database_url=url,
            jwt_secret_key="test-only-signing-key",
        )
        assert configured.database_url.startswith("postgresql+psycopg://")


def test_alembic_migrations_match_all_registered_models(tmp_path, monkeypatch):
    assert len(models.__all__) == len(Base.metadata.tables)
    database_path = tmp_path / "migration-test.sqlite"
    database_url = f"sqlite:///{database_path.as_posix()}"
    monkeypatch.setattr(settings, "database_url", database_url)
    config = Config(str(Path(__file__).parents[1] / "alembic.ini"))

    command.upgrade(config, "56abfe0de298")
    migration_engine = create_engine(database_url)
    with migration_engine.begin() as connection:
        connection.execute(text("INSERT INTO roles (id, name) VALUES (1, 'customer')"))
        connection.execute(text(
            "INSERT INTO users (id, role_id, email, full_name, password_hash) "
            "VALUES (1, 1, 'migration@foodie-test.example.com', 'Migration Test', 'test-hash')"
        ))
        connection.execute(text("INSERT INTO carts (id, user_id) VALUES (1, 1)"))
    migration_engine.dispose()

    command.upgrade(config, "head")
    migration_engine = create_engine(database_url)
    try:
        with migration_engine.connect() as connection:
            differences = compare_metadata(MigrationContext.configure(connection), Base.metadata)
            saved_cart = connection.execute(
                text("SELECT id, coupon_id FROM carts WHERE id = 1")
            ).one()
    finally:
        migration_engine.dispose()

    assert differences == []
    assert saved_cart == (1, None)


def test_catalog_preflights_allow_production_frontend():
    origin = "https://foodie-online-food-delivery-web-app.vercel.app"
    paths = (
        "/api/v1/coupons",
        "/api/v1/food-categories",
        "/api/v1/restaurant-categories",
        "/api/v1/restaurants?limit=100",
        "/api/v1/products?limit=100",
    )
    with TestClient(app) as client:
        for path in paths:
            response = client.options(
                path,
                headers={
                    "Origin": origin,
                    "Access-Control-Request-Method": "GET",
                    "Access-Control-Request-Headers": "authorization,content-type",
                },
            )
            assert response.status_code == 200
            assert response.headers["access-control-allow-origin"] == origin
            assert response.headers["access-control-allow-credentials"] == "true"
            assert "GET" in response.headers["access-control-allow-methods"]


def test_catalog_apis_succeed_with_complete_test_schema():
    paths = (
        "/api/v1/coupons",
        "/api/v1/food-categories",
        "/api/v1/restaurant-categories",
        "/api/v1/restaurants?limit=100",
        "/api/v1/products?limit=100",
    )
    with TestClient(app) as client:
        for path in paths:
            response = client.get(path)
            assert response.status_code == 200, f"{path}: {response.text}"
            assert response.json() == []


def test_cors_headers_are_added_to_unhandled_error_responses():
    origin = "https://foodie-online-food-delivery-web-app.vercel.app"
    with TestClient(app, raise_server_exceptions=False) as client:
        response = client.get("/__test__/unhandled-error", headers={"Origin": origin})

    assert response.status_code == 500
    assert response.headers["access-control-allow-origin"] == origin
    assert response.headers["access-control-allow-credentials"] == "true"


def test_refresh_cookie_can_be_configured_for_cross_site_production(monkeypatch):
    monkeypatch.setattr(settings, "refresh_cookie_secure", True)
    monkeypatch.setattr(settings, "refresh_cookie_samesite", "none")
    with TestClient(app) as client:
        response = client.post("/api/v1/auth/register", json={
            "email": "secure-cookie@foodie-test.example.com",
            "full_name": "Secure Cookie Customer",
            "password": "a-strong-test-password",
        })

    assert response.status_code == 201, response.text
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie
    assert "secure" in cookie
    assert "samesite=none" in cookie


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

