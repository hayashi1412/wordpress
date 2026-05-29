from pydantic import BaseModel, Field, HttpUrl


class CheckoutCreateRequest(BaseModel):
    """POST /api/checkout のリクエスト"""

    product_id: int = Field(..., gt=0, description="WooCommerce の商品 ID")
    quantity: int = Field(1, ge=1, le=99)
    success_url: HttpUrl | None = Field(
        default=None,
        description="決済成功時のリダイレクト URL（未指定時は .env の STRIPE_SUCCESS_URL）",
    )
    cancel_url: HttpUrl | None = Field(
        default=None,
        description="決済キャンセル時のリダイレクト URL（未指定時は .env の STRIPE_CANCEL_URL）",
    )


class CheckoutCreateResponse(BaseModel):
    checkout_url: str
    session_id: str


class StripeWebhookResponse(BaseModel):
    received: bool = True
    event_type: str | None = None
    order_id: int | None = None
    message: str | None = None
