from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    email: EmailStr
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
