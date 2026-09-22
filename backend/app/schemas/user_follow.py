from pydantic import BaseModel


class UserFollowStatus(BaseModel):
    user_id: int
    following: bool
    follower_count: int


class UserFollowingList(BaseModel):
    user_ids: list[int]
