from datetime import datetime

from pydantic import BaseModel, Field


class NotificationItem(BaseModel):
    id: int
    type: str
    title: str
    body: str
    payload_json: str | None
    read_at: datetime | None
    created_at: datetime
    is_read: bool


class NotificationListResponse(BaseModel):
    items: list[NotificationItem]
    unread_count: int


class MarkNotificationsReadRequest(BaseModel):
    notification_ids: list[int] = Field(default_factory=list)
