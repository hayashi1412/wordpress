from datetime import datetime

from pydantic import BaseModel, Field


class CreateSocialGiftRequest(BaseModel):
    product_id: int
    message: str | None = Field(default=None, max_length=500)


class CreateSocialGiftResponse(BaseModel):
    id: int
    claim_token: str
    claim_url: str
    product_name: str
    status: str


class SocialGiftPreview(BaseModel):
    id: int
    product_id: int
    product_name: str
    product_price: int
    message: str | None
    status: str
    sender_display_name: str | None = None
    claimed: bool


class ClaimSocialGiftRequest(BaseModel):
    recipient_name: str = Field(min_length=1, max_length=128)
    shipping_address: str = Field(min_length=5, max_length=2000)


class ClaimSocialGiftResponse(BaseModel):
    ok: bool
    message: str
