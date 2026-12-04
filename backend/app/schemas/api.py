from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator
from typing import Annotated


ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: EmailStr
    full_name: str
    phone: str | None
    role: str


class RegisterInput(BaseModel):
    email: EmailStr
    full_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]
    password: Annotated[str, StringConstraints(min_length=8, max_length=128)]
    phone: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=7, max_length=32)] = None


class LoginInput(BaseModel):
    email: EmailStr
    password: Annotated[str, StringConstraints(min_length=1, max_length=128)]
    remember_me: bool = False


class ProfileUpdate(BaseModel):
    full_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]
    email: EmailStr
    phone: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=7, max_length=32)] = None


class PasswordChangeInput(BaseModel):
    current_password: Annotated[str, StringConstraints(min_length=1, max_length=128)]
    new_password: Annotated[str, StringConstraints(min_length=8, max_length=128)]


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead


class RestaurantCreate(BaseModel):
    name: ShortText
    description: str | None = Field(default=None, max_length=2000)
    phone: str | None = Field(default=None, max_length=32)
    address: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=300)]
    city: ShortText
    category_id: int | None = Field(default=None, gt=0)
    minimum_order: Decimal = Field(default=Decimal("0"), ge=0, max_digits=10, decimal_places=2)


class RestaurantUpdate(BaseModel):
    name: ShortText | None = None
    description: str | None = Field(default=None, max_length=2000)
    phone: str | None = Field(default=None, max_length=32)
    address: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=300)] | None = None
    city: ShortText | None = None
    category_id: int | None = Field(default=None, gt=0)
    is_open: bool | None = None
    minimum_order: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)


class RestaurantRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    description: str | None
    phone: str | None
    address: str
    city: str
    is_open: bool
    category_id: int | None
    minimum_order: Decimal
    category_name: str | None = None


class ProductCreate(BaseModel):
    restaurant_id: int = Field(gt=0)
    category_id: int | None = Field(default=None, gt=0)
    name: ShortText
    description: str | None = Field(default=None, max_length=2000)
    price: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    dietary_type: str | None = Field(default=None, pattern="^(vegetarian|vegan|non_vegetarian)$")
    is_available: bool = True
    image_urls: list[Annotated[str, StringConstraints(min_length=1, max_length=1000)]] = Field(default_factory=list)


class ProductUpdate(BaseModel):
    category_id: int | None = Field(default=None, gt=0)
    name: ShortText | None = None
    description: str | None = Field(default=None, max_length=2000)
    price: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    dietary_type: str | None = Field(default=None, pattern="^(vegetarian|vegan|non_vegetarian)$")
    is_available: bool | None = None
    image_urls: list[Annotated[str, StringConstraints(min_length=1, max_length=1000)]] | None = None


class ProductRead(BaseModel):
    id: int
    restaurant_id: int
    category_id: int | None
    name: str
    description: str | None
    price: Decimal
    dietary_type: str | None
    is_available: bool
    image_urls: list[str]
    category_name: str | None = None


class CartItemInput(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(ge=1, le=99)


class CartLineRead(BaseModel):
    product_id: int
    restaurant_id: int
    category_id: int | None
    name: str
    image_url: str | None
    unit_price: Decimal
    quantity: int
    line_total: Decimal


class CartRead(BaseModel):
    items: list[CartLineRead]
    subtotal: Decimal
    tax: Decimal
    delivery_fee: Decimal
    coupon_code: str | None
    discount: Decimal
    minimum_order: Decimal
    free_delivery_threshold: Decimal
    total: Decimal


class CouponApplyInput(BaseModel):
    code: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=32)]


class CancelOrderInput(BaseModel):
    reason: str | None = Field(default=None, max_length=300)


class WishlistItemInput(BaseModel):
    product_id: int = Field(gt=0)


class WishlistRead(BaseModel):
    product_ids: list[int]


class AddressInput(BaseModel):
    label: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)] = "Home"
    recipient_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]
    phone: Annotated[str, StringConstraints(strip_whitespace=True, min_length=7, max_length=32)]
    address_line: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=300)]
    city: ShortText
    postal_code: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=20)]
    is_default: bool = False


class AddressRead(AddressInput):
    model_config = ConfigDict(from_attributes=True)
    id: int


class OrderCreate(BaseModel):
    address_id: int = Field(gt=0)
    payment_method: str = Field(pattern="^(cash_on_delivery|razorpay)$")
    coupon_code: str | None = Field(default=None, max_length=32)
    delivery_instructions: str | None = Field(default=None, max_length=300)


class OrderItemRead(BaseModel):
    product_id: int | None
    product_name: str
    unit_price: Decimal
    quantity: int


class OrderStatusEventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    status: str
    note: str | None
    created_at: datetime


class OrderRead(BaseModel):
    id: int
    order_number: str
    restaurant_id: int
    status: str
    cancellation_reason: str | None
    payment_method: str | None
    payment_status: str | None
    subtotal: Decimal
    tax: Decimal
    delivery_fee: Decimal
    discount: Decimal
    total: Decimal
    created_at: datetime
    items: list[OrderItemRead]
    status_history: list[OrderStatusEventRead]


class CouponInput(BaseModel):
    code: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=32)]
    discount_type: str = Field(pattern="^(percent|amount)$")
    discount_value: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    minimum_order: Decimal = Field(default=Decimal("0"), ge=0, max_digits=10, decimal_places=2)
    expires_at: datetime | None = None
    is_active: bool = True

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        normalized = value.upper()
        if not normalized.replace("-", "").replace("_", "").isalnum():
            raise ValueError("Coupon code may contain only letters, numbers, hyphens, and underscores.")
        return normalized

    @field_validator("discount_value")
    @classmethod
    def validate_percentage(cls, value: Decimal, info):
        if info.data.get("discount_type") == "percent" and value > 100:
            raise ValueError("Percentage discounts cannot exceed 100.")
        return value


class UserRoleUpdate(BaseModel):
    role: str = Field(pattern="^(customer|admin|restaurant_owner|delivery_partner)$")


class RazorpayVerification(BaseModel):
    razorpay_order_id: Annotated[str, StringConstraints(min_length=1, max_length=120)]
    razorpay_payment_id: Annotated[str, StringConstraints(min_length=1, max_length=120)]
    razorpay_signature: Annotated[str, StringConstraints(min_length=1, max_length=256)]


class ReviewInput(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=2000)

