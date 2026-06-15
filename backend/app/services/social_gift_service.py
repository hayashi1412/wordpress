"""ソーシャルギフト"""

from __future__ import annotations

import secrets
from datetime import datetime

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.social_gift import SocialGift, SocialGiftStatus
from app.schemas.social_gift import (
    ClaimSocialGiftResponse,
    CreateSocialGiftResponse,
    SocialGiftPreview,
)
from app.services import notification_service
from app.services.product_catalog import catalog


def _claim_url(token: str) -> str:
    base = settings.FRONTEND_URL.rstrip("/")
    return f"{base}/gift/{token}"


def create_gift(
    db: Session,
    *,
    sender_user_id: int,
    product_id: int,
    message: str | None,
) -> CreateSocialGiftResponse:
    product = catalog.get_product(db, product_id)
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product not found: {product_id}",
        )

    token = secrets.token_urlsafe(32)
    row = SocialGift(
        claim_token=token,
        sender_user_id=sender_user_id,
        product_id=product_id,
        product_name=product.name,
        product_price=int(product.price),
        message=message.strip() if message else None,
        status=SocialGiftStatus.PENDING_CLAIM.value,
    )
    db.add(row)
    db.commit()
    db.refresh(row)

    return CreateSocialGiftResponse(
        id=row.id,
        claim_token=token,
        claim_url=_claim_url(token),
        product_name=row.product_name,
        status=row.status,
    )


def get_gift_by_token(db: Session, token: str) -> SocialGiftPreview:
    row = db.query(SocialGift).filter(SocialGift.claim_token == token).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="ギフトが見つかりません")

    claimed = row.status != SocialGiftStatus.PENDING_CLAIM.value
    return SocialGiftPreview(
        id=row.id,
        product_id=row.product_id,
        product_name=row.product_name,
        product_price=row.product_price,
        message=row.message,
        status=row.status,
        claimed=claimed,
    )


def claim_gift(
    db: Session,
    token: str,
    *,
    recipient_name: str,
    shipping_address: str,
) -> ClaimSocialGiftResponse:
    row = db.query(SocialGift).filter(SocialGift.claim_token == token).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="ギフトが見つかりません")

    if row.status != SocialGiftStatus.PENDING_CLAIM.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="このギフトはすでに受け取り済みです",
        )

    row.recipient_name = recipient_name.strip()
    row.shipping_address = shipping_address.strip()
    row.status = SocialGiftStatus.ADDRESS_RECEIVED.value
    row.claimed_at = datetime.utcnow()
    db.commit()

    notification_service.create_notification(
        db,
        user_id=row.sender_user_id,
        type="gift_claimed",
        title="ギフトが受け取られました",
        body=f"{row.product_name} — {recipient_name} さんが住所を登録しました",
        payload={"gift_id": row.id, "product_id": row.product_id},
    )

    return ClaimSocialGiftResponse(
        ok=True,
        message="ありがとうございます。ギフトの発送準備を進めます。",
    )
