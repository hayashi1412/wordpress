from datetime import datetime

from pydantic import BaseModel, Field


class CreatorPostItem(BaseModel):
    id: int
    user_id: int
    caption: str | None = None
    theme: str | None = None
    product_id: int | None = None
    rating: int | None = None
    image_urls: list[str] = Field(default_factory=list)
    video_url: str | None = None
    thumbnail_url: str | None = None
    tags: list[str] = Field(default_factory=list)
    is_published: bool = True
    created_at: datetime


class CreatorPostList(BaseModel):
    items: list[CreatorPostItem]
    total: int


class CreatorPostCreateResponse(BaseModel):
    ok: bool = True
    post: CreatorPostItem
    message: str = "投稿しました"


class CreatorPostDeleteResponse(BaseModel):
    ok: bool = True
    post_id: int
    message: str = "投稿を削除しました"


class CreatorPostDetail(CreatorPostItem):
    like_count: int = 0
    comment_count: int = 0
    liked_by_me: bool = False


class ProductReviewItem(CreatorPostItem):
    author_name: str | None = None


class ProductReviewList(BaseModel):
    items: list[ProductReviewItem]
    total: int
    average_rating: float = 0
    review_count: int = 0


class TogglePostLikeResponse(BaseModel):
    post_id: int
    like_count: int
    liked_by_me: bool


class CreatorPostCommentItem(BaseModel):
    id: int
    post_id: int
    user_id: int
    author_name: str | None = None
    body: str
    created_at: datetime


class CreatorPostCommentList(BaseModel):
    items: list[CreatorPostCommentItem]
    total: int


class CreatePostCommentRequest(BaseModel):
    body: str = Field(min_length=1, max_length=1000)


class CreatorPostCommentCreateResponse(BaseModel):
    ok: bool = True
    comment: CreatorPostCommentItem
