from datetime import datetime

from pydantic import BaseModel, Field, field_validator


class CreateSocialGiftRequest(BaseModel):
    product_id: int
    message: str | None = Field(default=None, max_length=500)
    frontend_url: str | None = Field(default=None, max_length=200)


class CreateSocialGiftResponse(BaseModel):
    id: int
    claim_token: str
    claim_url: str
    product_name: str
    status: str
    message: str | None = None


class SocialGiftPreview(BaseModel):
    id: int
    product_id: int
    product_name: str
    product_price: int
    product_image_url: str | None = None
    message: str | None
    status: str
    sender_display_name: str | None = None
    claimed: bool


class SocialGiftListItem(BaseModel):
    id: int
    product_id: int
    product_name: str
    product_price: int
    product_image_url: str | None = None
    message: str | None = None
    status: str
    claim_url: str
    recipient_name: str | None = None
    created_at: datetime
    claimed_at: datetime | None = None


class SentSocialGiftsResponse(BaseModel):
    items: list[SocialGiftListItem]


class ClaimSocialGiftRequest(BaseModel):
    recipient_name: str = Field(min_length=1, max_length=128)
    postal_code: str = Field(min_length=7, max_length=8)
    address_region: str = Field(min_length=2, max_length=256)
    address_detail: str = Field(min_length=1, max_length=1000)

    @field_validator("postal_code")
    @classmethod
    def normalize_postal_code(cls, value: str) -> str:
        digits = "".join(ch for ch in value if ch.isdigit())
        if len(digits) != 7:
            raise ValueError("郵便番号は7桁で入力してください")
        return digits


class ClaimSocialGiftResponse(BaseModel):
    ok: bool
    message: str
