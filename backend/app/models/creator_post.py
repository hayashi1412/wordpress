import json
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class CreatorPost(Base):
    """販売以外のソーシャル投稿（画像・動画 + キャプション）"""

    __tablename__ = "creator_posts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    caption: Mapped[str | None] = mapped_column(Text, nullable=True)
    theme: Mapped[str | None] = mapped_column(String(80), nullable=True)
    product_id: Mapped[int | None] = mapped_column(Integer, index=True, nullable=True)
    rating: Mapped[int | None] = mapped_column(Integer, nullable=True)
    image_urls: Mapped[str | None] = mapped_column(Text, nullable=True)
    video_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    thumbnail_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    tags: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )

    def image_urls_list(self) -> list[str]:
        if not self.image_urls:
            return []
        try:
            parsed = json.loads(self.image_urls)
            if isinstance(parsed, list):
                return [str(url) for url in parsed if url]
        except (TypeError, ValueError, json.JSONDecodeError):
            pass
        return []

    def set_image_urls(self, urls: list[str]) -> None:
        self.image_urls = json.dumps(urls, ensure_ascii=False) if urls else None

    def tags_list(self) -> list[str]:
        if not self.tags:
            return []
        try:
            parsed = json.loads(self.tags)
            if isinstance(parsed, list):
                return [str(tag).strip() for tag in parsed if str(tag).strip()]
        except (TypeError, ValueError, json.JSONDecodeError):
            pass
        return []

    def set_tags(self, tags: list[str]) -> None:
        self.tags = json.dumps(tags, ensure_ascii=False) if tags else None
