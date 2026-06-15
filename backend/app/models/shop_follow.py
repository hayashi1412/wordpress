from datetime import datetime

from sqlalchemy import DateTime, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class ShopFollow(Base):
    """ショップ（WordPress 出品者ユーザー ID）へのフォロー"""

    __tablename__ = "shop_follows"
    __table_args__ = (
        UniqueConstraint("follower_user_id", "shop_id", name="uq_shop_follow"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    follower_user_id: Mapped[int] = mapped_column(index=True, nullable=False)
    shop_id: Mapped[int] = mapped_column(index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )
