"""ソーシャルギフト"""

from __future__ import annotations

import secrets
from datetime import datetime
from urllib.parse import urlparse
import re

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.social_gift import SocialGift, SocialGiftStatus
from app.models.user_profile import UserProfile
from app.schemas.social_gift import (
    ClaimSocialGiftResponse,
    CreateSocialGiftResponse,
    SentSocialGiftsResponse,
    SocialGiftListItem,
    SocialGiftPreview,
)
from app.services import notification_service
from app.services.product_catalog import catalog
from app.services.wordpress_shop_client import fetch_wordpress_user_by_id


def _format_postal_code(digits: str) -> str:
    return f"{digits[:3]}-{digits[3:]}"


def build_shipping_address(postal_code: str, address_region: str, address_detail: str) -> str:
    region = address_region.strip()
    detail = address_detail.strip()
    return f"〒{_format_postal_code(postal_code)}\n{region}\n{detail}"


def _is_allowed_frontend_url(url: str) -> bool:
    normalized = url.rstrip("/")
    if normalized in settings.cors_origins_list:
        return True
    if normalized.startswith("http://localhost") or normalized.startswith("http://127.0.0.1"):
        return True
    if any(host in normalized for host in ("ngrok-free.dev", "ngrok-free.app", "ngrok.io")):
        return True
    return False


def resolve_frontend_base(
    *,
    frontend_url: str | None = None,
    origin: str | None = None,
    referer: str | None = None,
) -> str:
    candidates: list[str] = []
    if frontend_url and frontend_url.strip():
        candidates.append(frontend_url.strip().rstrip("/"))
    if origin and origin.strip():
        candidates.append(origin.strip().rstrip("/"))
    if referer and referer.strip():
        parsed = urlparse(referer.strip())
        if parsed.scheme and parsed.netloc:
            candidates.append(f"{parsed.scheme}://{parsed.netloc}")

    for url in candidates:
        if _is_allowed_frontend_url(url):
            return url
    return settings.FRONTEND_URL.rstrip("/")


def _claim_url(token: str, *, frontend_base: str | None = None) -> str:
    base = (frontend_base or settings.FRONTEND_URL).rstrip("/")
    return f"{base}/gift/{token}"


def _product_image_url(product) -> str | None:
    if product.image_url:
        return str(product.image_url)
    if product.image_urls:
        return str(product.image_urls[0])
    return None


def _sender_display_name(db: Session, user_id: int) -> str | None:
    row = db.query(UserProfile).filter(UserProfile.user_id == user_id).first()
    if row and row.display_name and row.display_name.strip():
        return row.display_name.strip()
    try:
        wp_user = fetch_wordpress_user_by_id(user_id)
        if wp_user:
            name = str(
                wp_user.get("display_name") or wp_user.get("user_nicename") or ""
            ).strip()
            if name:
                return name
    except Exception:
        pass
    return None


def _to_list_item(row: SocialGift) -> SocialGiftListItem:
    return SocialGiftListItem(
        id=row.id,
        product_id=row.product_id,
        product_name=row.product_name,
        product_price=row.product_price,
        product_image_url=row.product_image_url,
        message=row.message,
        status=row.status,
        claim_url=_claim_url(row.claim_token),
        recipient_name=row.recipient_name,
        created_at=row.created_at,
        claimed_at=row.claimed_at,
    )


def create_gift(
    db: Session,
    *,
    sender_user_id: int,
    product_id: int,
    message: str | None,
    frontend_base: str | None = None,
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
        product_image_url=_product_image_url(product),
        message=message.strip() if message else None,
        status=SocialGiftStatus.PENDING_CLAIM.value,
    )
    db.add(row)
    db.commit()
    db.refresh(row)

    base = frontend_base or settings.FRONTEND_URL.rstrip("/")
    return CreateSocialGiftResponse(
        id=row.id,
        claim_token=token,
        claim_url=_claim_url(token, frontend_base=base),
        product_name=row.product_name,
        status=row.status,
        message=row.message,
    )


def list_sent_gifts(db: Session, *, sender_user_id: int) -> SentSocialGiftsResponse:
    rows = (
        db.query(SocialGift)
        .filter(SocialGift.sender_user_id == sender_user_id)
        .order_by(SocialGift.created_at.desc())
        .limit(100)
        .all()
    )
    return SentSocialGiftsResponse(items=[_to_list_item(row) for row in rows])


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
        product_image_url=row.product_image_url,
        message=row.message,
        status=row.status,
        sender_display_name=_sender_display_name(db, row.sender_user_id),
        claimed=claimed,
    )


def claim_gift(
    db: Session,
    token: str,
    *,
    recipient_name: str,
    postal_code: str,
    address_region: str,
    address_detail: str,
) -> ClaimSocialGiftResponse:
    row = db.query(SocialGift).filter(SocialGift.claim_token == token).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="ギフトが見つかりません")

    if row.status != SocialGiftStatus.PENDING_CLAIM.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="このギフトはすでに受け取り済みです",
        )

    digits = re.sub(r"\D", "", postal_code)
    if len(digits) != 7:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="郵便番号は7桁で入力してください",
        )

    row.recipient_name = recipient_name.strip()
    row.postal_code = digits
    row.shipping_address = build_shipping_address(digits, address_region, address_detail)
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
