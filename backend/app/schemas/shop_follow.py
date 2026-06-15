from pydantic import BaseModel, Field


class ShopFollowStatus(BaseModel):
    shop_id: int
    following: bool = False
    follower_count: int = Field(ge=0)
