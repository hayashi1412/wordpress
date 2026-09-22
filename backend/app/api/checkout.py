"""Stripe Checkout セッション作成 API"""

from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException, status

from app.core.config import settings
from app.schemas.checkout import CheckoutCreateRequest, CheckoutCreateResponse
from app.services.stripe_service import create_checkout_session
from app.services.woocommerce_client import WooCommerceClient

logger = logging.getLogger(__name__)

router = APIRouter()


def _get_wc_client() -> WooCommerceClient:
    if not settings.woocommerce_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="WooCommerce API キー（.env）が未設定です",
        )
    return WooCommerceClient(
        base_url=settings.WOOCOMMERCE_URL,
        consumer_key=settings.WOOCOMMERCE_CONSUMER_KEY,
        consumer_secret=settings.WOOCOMMERCE_CONSUMER_SECRET,
        verify_ssl=settings.WOOCOMMERCE_VERIFY_SSL,
    )


@router.post("/checkout", response_model=CheckoutCreateResponse)
def create_checkout(body: CheckoutCreateRequest) -> CheckoutCreateResponse:
    """
    WooCommerce 商品 ID と数量から Stripe Checkout セッションを作成し、
    決済ページ URL を返します。
    """
    wc = _get_wc_client()

    try:
        _product, unit_price, shipping_fee, product_name = wc.get_product_for_checkout(body.product_id)
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Failed to fetch WooCommerce product %s", body.product_id)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"商品 ID {body.product_id} が見つかりません",
        ) from exc

    success_url = str(body.success_url) if body.success_url else settings.STRIPE_SUCCESS_URL
    cancel_url = str(body.cancel_url) if body.cancel_url else settings.STRIPE_CANCEL_URL

    if "{CHECKOUT_SESSION_ID}" not in success_url:
        sep = "&" if "?" in success_url else "?"
        success_url = f"{success_url}{sep}session_id={{CHECKOUT_SESSION_ID}}"

    session = create_checkout_session(
        product_id=body.product_id,
        product_name=product_name,
        unit_amount_yen=unit_price,
        shipping_fee_yen=shipping_fee,
        quantity=body.quantity,
        success_url=success_url,
        cancel_url=cancel_url,
    )

    return CheckoutCreateResponse(
        checkout_url=session.url,  # type: ignore[arg-type]
        session_id=session.id,
    )
