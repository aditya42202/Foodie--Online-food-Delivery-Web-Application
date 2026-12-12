from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.config import settings
from app.database import engine
from app.routers import addresses, admin, auth, catalog, delivery, engagement, orders, owner, payments, shopping

fastapi_app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Foodie REST API backed by PostgreSQL.",
)

prefix = settings.api_prefix
for router in (
    auth.router,
    catalog.router,
    addresses.router,
    shopping.router,
    orders.router,
    payments.router,
    admin.router,
    owner.router,
    delivery.router,
    engagement.router,
):
    fastapi_app.include_router(router, prefix=prefix)

upload_path = settings.upload_dir
upload_path.mkdir(parents=True, exist_ok=True)
fastapi_app.mount("/uploads", StaticFiles(directory=upload_path), name="uploads")


@fastapi_app.get("/health")
def health():
    return {"status": "ok"}


@fastapi_app.get("/health/database")
def database_health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except SQLAlchemyError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="PostgreSQL is unavailable. Check DATABASE_URL and database status.",
        ) from error
    return {"status": "ok", "database": "postgresql"}


app = CORSMiddleware(
    app=fastapi_app,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Razorpay-Signature"],
)

