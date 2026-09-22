from datetime import datetime

from pydantic import BaseModel, Field


class ShopDmMessage(BaseModel):
    id: int
    sender_user_id: int
    body: str
    image_url: str | None = None
    file_url: str | None = None
    file_name: str | None = None
    created_at: datetime
    is_mine: bool = False


class ShopDmThread(BaseModel):
    conversation_id: int
    shop_id: int
    shop_name: str
    buyer_user_id: int
    viewer_user_id: int
    messages: list[ShopDmMessage] = Field(default_factory=list)


class SendShopDmRequest(BaseModel):
    body: str = Field(default="", max_length=2000)
