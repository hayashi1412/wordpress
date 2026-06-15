"""ソーシャルギフト API"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps_wp import get_wp_user_id_required
from app.core.database import get_db
from app.schemas.social_gift import (
    ClaimSocialGiftRequest,
    ClaimSocialGiftResponse,
    CreateSocialGiftRequest,
    CreateSocialGiftResponse,
    SocialGiftPreview,
)
from app.services import social_gift_service

router = APIRouter(prefix="/gifts", tags=["gifts"])


@router.post("", response_model=CreateSocialGiftResponse)
def create_social_gift(
    payload: CreateSocialGiftRequest,
    db: Session = Depends(get_db),
    sender_user_id: int = Depends(get_wp_user_id_required),
) -> CreateSocialGiftResponse:
    return social_gift_service.create_gift(
        db,
        sender_user_id=sender_user_id,
        product_id=payload.product_id,
        message=payload.message,
    )


@router.get("/claim/{token}", response_model=SocialGiftPreview)
def preview_social_gift(
    token: str,
    db: Session = Depends(get_db),
) -> SocialGiftPreview:
    return social_gift_service.get_gift_by_token(db, token)


@router.post("/claim/{token}", response_model=ClaimSocialGiftResponse)
def claim_social_gift(
    token: str,
    payload: ClaimSocialGiftRequest,
    db: Session = Depends(get_db),
) -> ClaimSocialGiftResponse:
    return social_gift_service.claim_gift(
        db,
        token,
        recipient_name=payload.recipient_name,
        shipping_address=payload.shipping_address,
    )
