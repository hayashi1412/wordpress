from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    """メールアドレスまたは WordPress ユーザー名（user_nicename）"""
    email: str = Field(min_length=1)
    password: str = Field(min_length=1)


class WordPressLoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: int | None = None
    user_email: str | None = None
    user_display_name: str | None = None
    user_nicename: str | None = None


class WordPressValidateResponse(BaseModel):
    valid: bool = True
    code: str | None = None
