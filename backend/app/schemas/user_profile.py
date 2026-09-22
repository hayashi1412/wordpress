from pydantic import BaseModel, Field


class UserProfileStats(BaseModel):
    listing_count: int = Field(ge=0)
    post_count: int = Field(ge=0, default=0)
    follower_count: int = Field(ge=0)
    following_count: int = Field(ge=0)


class UserProfileResponse(BaseModel):
    user_id: int
    display_name: str | None = None
    bio: str | None = None
    avatar_url: str | None = None
    stats: UserProfileStats


class UpdateUserProfileRequest(BaseModel):
    display_name: str | None = Field(default=None, max_length=128)
    bio: str | None = Field(default=None, max_length=500)
    avatar_url: str | None = Field(default=None, max_length=512)


class PublicUserLookup(BaseModel):
    id: int
    user_nicename: str
    display_name: str | None = None
    avatar_url: str | None = None
