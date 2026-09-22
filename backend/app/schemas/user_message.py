from datetime import datetime

from pydantic import BaseModel, Field


class UserMessageItem(BaseModel):
    id: int
    sender_user_id: int
    body: str
    image_url: str | None = None
    file_url: str | None = None
    file_name: str | None = None
    created_at: datetime
    is_mine: bool


class UserMessageThread(BaseModel):
    conversation_id: int
    peer_user_id: int
    viewer_user_id: int
    messages: list[UserMessageItem]


class SendUserMessageRequest(BaseModel):
    body: str = Field(default="", max_length=4000)


class InboxThreadItem(BaseModel):
    kind: str  # "user" | "shop" | "shop_seller"
    thread_id: int
    peer_id: int
    peer_label: str
    peer_nicename: str | None = None
    shop_id: int | None = None
    shop_nicename: str | None = None
    last_message: str | None
    last_message_at: datetime | None
    unread_count: int = 0


class InboxResponse(BaseModel):
    threads: list[InboxThreadItem]
    notifications_unread: int
