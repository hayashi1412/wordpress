from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class ShopConversation(Base):
    """購入者 ↔ ショップ（出品者 WP ユーザー ID）の DM スレッド"""

    __tablename__ = "shop_conversations"
    __table_args__ = (
        UniqueConstraint("buyer_user_id", "shop_id", name="uq_shop_conversation"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    buyer_user_id: Mapped[int] = mapped_column(index=True, nullable=False)
    shop_id: Mapped[int] = mapped_column(index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False
    )

    messages: Mapped[list["ShopMessage"]] = relationship(
        back_populates="conversation",
        order_by="ShopMessage.created_at",
    )


class ShopMessage(Base):
    __tablename__ = "shop_messages"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    conversation_id: Mapped[int] = mapped_column(
        ForeignKey("shop_conversations.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    sender_user_id: Mapped[int] = mapped_column(index=True, nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False, default="")
    image_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    image_media_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    file_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    file_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    file_media_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )

    conversation: Mapped["ShopConversation"] = relationship(back_populates="messages")
