from datetime import datetime

from pydantic import BaseModel, Field


class UserMessageItem(BaseModel):
    id: int
    sender_user_id: int
    body: str
    created_at: datetime
    is_mine: bool


class UserMessageThread(BaseModel):
    conversation_id: int
    peer_user_id: int
    viewer_user_id: int
    messages: list[UserMessageItem]


class SendUserMessageRequest(BaseModel):
    body: str = Field(min_length=1, max_length=4000)


class InboxThreadItem(BaseModel):
    kind: str  # "user" | "shop" | "shop_seller"
    thread_id: int
    peer_id: int
    peer_label: str
    shop_id: int | None = None
    last_message: str | None
    last_message_at: datetime | None
    unread_count: int = 0


class InboxResponse(BaseModel):
    threads: list[InboxThreadItem]
    notifications_unread: int
