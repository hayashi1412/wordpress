from datetime import datetime
from enum import Enum

from sqlalchemy import DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class SocialGiftStatus(str, Enum):
    PENDING_CLAIM = "pending_claim"
    ADDRESS_RECEIVED = "address_received"
    CANCELLED = "cancelled"


class SocialGift(Base):
    """ソーシャルギフト — 受取人がリンクから住所入力して受け取る"""

    __tablename__ = "social_gifts"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    claim_token: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    sender_user_id: Mapped[int] = mapped_column(index=True, nullable=False)
    product_id: Mapped[int] = mapped_column(index=True, nullable=False)
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    product_price: Mapped[int] = mapped_column(Integer, nullable=False)
    product_image_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(
        String(32), default=SocialGiftStatus.PENDING_CLAIM.value, nullable=False
    )
    recipient_name: Mapped[str | None] = mapped_column(String(128), nullable=True)
    postal_code: Mapped[str | None] = mapped_column(String(16), nullable=True)
    shipping_address: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )
    claimed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
