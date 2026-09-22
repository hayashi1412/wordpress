from datetime import datetime

from sqlalchemy import DateTime, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class UserFollow(Base):
    """ユーザー間フォロー（WordPress ユーザー ID）"""

    __tablename__ = "user_follows"
    __table_args__ = (
        UniqueConstraint("follower_user_id", "following_user_id", name="uq_user_follow"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    follower_user_id: Mapped[int] = mapped_column(index=True, nullable=False)
    following_user_id: Mapped[int] = mapped_column(index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )
