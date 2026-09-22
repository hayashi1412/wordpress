from pydantic import BaseModel, Field


class ProductInteractionStats(BaseModel):
    product_id: int
    like_count: int = 0
    share_count: int = 0
    view_count: int = 0
    liked_by_me: bool = False


class ProductStatsBatchRequest(BaseModel):
    product_ids: list[int] = Field(default_factory=list, max_length=200)


class ProductStatsBatchResponse(BaseModel):
    items: list[ProductInteractionStats]


class ToggleLikeResponse(BaseModel):
    product_id: int
    liked: bool
    like_count: int


class ShareProductResponse(BaseModel):
    product_id: int
    share_count: int


class RecordViewResponse(BaseModel):
    product_id: int
    view_count: int
