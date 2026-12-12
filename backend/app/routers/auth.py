from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.database import get_db
from app.models import RefreshToken, Role, User
from app.schemas.api import LoginInput, PasswordChangeInput, ProfileUpdate, RegisterInput, TokenResponse, UserRead
from app.security import (
    create_access_token,
    get_current_user,
    hash_password,
    hash_refresh_token,
    issue_refresh_token,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["authentication"])
REFRESH_COOKIE = "foodie_refresh"


def public_user(user: User) -> UserRead:
    return UserRead(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        phone=user.phone,
        role=user.role.name,
    )


def set_refresh_cookie(response: Response, token: str, expires_at: datetime) -> None:
    max_age = max(0, int((expires_at - datetime.now(timezone.utc)).total_seconds()))
    response.set_cookie(
        REFRESH_COOKIE,
        token,
        max_age=max_age,
        expires=expires_at,
        httponly=True,
        secure=settings.refresh_cookie_secure,
        samesite=settings.refresh_cookie_samesite,
        path=f"{settings.api_prefix}/auth",
    )


def clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        REFRESH_COOKIE,
        path=f"{settings.api_prefix}/auth",
        secure=settings.refresh_cookie_secure,
        httponly=True,
        samesite=settings.refresh_cookie_samesite,
    )


def issue_pair(db: Session, user: User, response: Response, remember_days: int | None = None) -> TokenResponse:
    raw_token, expires_at = issue_refresh_token(remember_days)
    db.add(RefreshToken(
        user_id=user.id,
        token_hash=hash_refresh_token(raw_token),
        expires_at=expires_at,
    ))
    db.commit()
    set_refresh_cookie(response, raw_token, expires_at)
    return TokenResponse(access_token=create_access_token(user), user=public_user(user))


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterInput, response: Response, db: Session = Depends(get_db)):
    email = str(payload.email).strip().lower()
    if db.query(User.id).filter(User.email == email).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with that email already exists.")
    role = db.query(Role).filter(Role.name == "customer").one_or_none()
    if role is None:
        role = Role(name="customer")
        db.add(role)
        db.flush()
    user = User(
        role=role,
        email=email,
        full_name=payload.full_name,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email or phone is already registered.") from None
    return issue_pair(db, user, response)


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginInput, response: Response, db: Session = Depends(get_db)):
    user = (
        db.query(User)
        .options(joinedload(User.role))
        .filter(User.email == str(payload.email).strip().lower())
        .one_or_none()
    )
    if user is None or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Email or password is incorrect.")
    return issue_pair(
        db,
        user,
        response,
        settings.refresh_token_days if payload.remember_me else 1,
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh(request: Request, response: Response, db: Session = Depends(get_db)):
    raw_token = request.cookies.get(REFRESH_COOKIE)
    if not raw_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sign in to continue.")
    stored = (
        db.query(RefreshToken)
        .options(joinedload(RefreshToken.user).joinedload(User.role))
        .filter(RefreshToken.token_hash == hash_refresh_token(raw_token))
        .one_or_none()
    )
    now = datetime.now(timezone.utc)
    expiry = stored.expires_at if stored else now
    if expiry.tzinfo is None:
        expiry = expiry.replace(tzinfo=timezone.utc)
    if stored is None or stored.revoked_at is not None or expiry <= now or not stored.user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Your session expired. Sign in again.")
    stored.revoked_at = now
    return issue_pair(db, stored.user, response)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    raw_token = request.cookies.get(REFRESH_COOKIE)
    if raw_token:
        stored = db.query(RefreshToken).filter_by(token_hash=hash_refresh_token(raw_token)).one_or_none()
        if stored and stored.revoked_at is None:
            stored.revoked_at = datetime.now(timezone.utc)
            db.commit()
    clear_refresh_cookie(response)
    return None


@router.get("/me", response_model=UserRead)
def me(user: User = Depends(get_current_user)):
    return public_user(user)


@router.patch("/me", response_model=UserRead)
def update_me(
    payload: ProfileUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user.full_name = payload.full_name
    user.email = str(payload.email).strip().lower()
    user.phone = payload.phone
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email or phone is already registered.") from None
    db.refresh(user)
    return public_user(user)


@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    payload: PasswordChangeInput,
    response: Response,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect.")
    user.password_hash = hash_password(payload.new_password)
    db.query(RefreshToken).filter(
        RefreshToken.user_id == user.id,
        RefreshToken.revoked_at.is_(None),
    ).update({RefreshToken.revoked_at: datetime.now(timezone.utc)})
    db.commit()
    clear_refresh_cookie(response)
    return None

