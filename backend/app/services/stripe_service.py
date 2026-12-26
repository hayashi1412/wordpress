"""Stripe Checkout セッション作成"""

from __future__ import annotations

import logging

import stripe
from fastapi import HTTPException, status

from app.core.config import settings

logger = logging.getLogger(__name__)

# sk_* = 標準シークレットキー、rk_* = 制限付きキー（Checkout Sessions 等の Write が必要）
_VALID_STRIPE_SECRET_PREFIXES = (
    "sk_test_",
    "sk_live_",
    "rk_test_",
    "rk_live_",
)


def is_valid_stripe_secret_key(key: str) -> bool:
    key = key.strip()
    return any(key.startswith(prefix) for prefix in _VALID_STRIPE_SECRET_PREFIXES)


def _ensure_stripe_api_key() -> None:
    if not settings.stripe_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Stripe が未設定です（.env に STRIPE_SECRET_KEY を設定してください）",
        )
    key = settings.STRIPE_SECRET_KEY.strip()
    if not is_valid_stripe_secret_key(key):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "STRIPE_SECRET_KEY の形式が正しくありません。"
                "sk_test_ / sk_live_（シークレットキー）または rk_test_ / rk_live_（制限付きキー）を設定してください。"
                "pk_... や mk_... は使用できません。"
            ),
        )
    stripe.api_key = key


def create_checkout_session(
    *,
    product_id: int,
    product_name: str,
    unit_amount_yen: int,
    shipping_fee_yen: int = 0,
    quantity: int,
    success_url: str,
    cancel_url: str,
) -> stripe.checkout.Session:
    """
    Stripe Checkout セッションを作成する。
    unit_amount_yen: 日本円の整数金額（Stripe JPY は最小単位 = 1円）
    """
    _ensure_stripe_api_key()

    if unit_amount_yen <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="商品の価格が不正です",
        )

    currency = settings.STRIPE_CURRENCY.lower()
    logger.info(
        "Creating Stripe Checkout: product_id=%s qty=%s amount=%s shipping=%s %s",
        product_id,
        quantity,
        unit_amount_yen,
        shipping_fee_yen,
        currency,
    )

    line_items: list[dict] = [
        {
            "price_data": {
                "currency": currency,
                "unit_amount": unit_amount_yen,
                "product_data": {"name": product_name},
            },
            "quantity": quantity,
        }
    ]
    if shipping_fee_yen > 0:
        line_items.append(
            {
                "price_data": {
                    "currency": currency,
                    "unit_amount": shipping_fee_yen,
                    "product_data": {"name": "送料"},
                },
                "quantity": 1,
            }
        )

    try:
        session = stripe.checkout.Session.create(
            mode="payment",
            line_items=line_items,
            shipping_address_collection={"allowed_countries": ["JP"]},
            phone_number_collection={"enabled": True},
            metadata={
                "woocommerce_product_id": str(product_id),
                "quantity": str(quantity),
                "shipping_fee_yen": str(shipping_fee_yen),
            },
            success_url=success_url,
            cancel_url=cancel_url,
        )
    except stripe.StripeError as exc:
        logger.exception("Stripe Checkout Session.create failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Stripe 決済ページの作成に失敗しました: {exc.user_message or str(exc)}",
        ) from exc

    if not session.url or not session.id:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Stripe から checkout URL を取得できませんでした",
        )

    logger.info("Stripe Checkout created: session_id=%s", session.id)
    return session


def construct_webhook_event(payload: bytes, signature_header: str | None) -> stripe.Event:
    """Webhook 署名を検証して Stripe イベントを返す"""
    _ensure_stripe_api_key()
    if not settings.STRIPE_WEBHOOK_SECRET:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="STRIPE_WEBHOOK_SECRET が未設定です",
        )
    if not signature_header:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Stripe-Signature ヘッダーがありません",
        )

    try:
        return stripe.Webhook.construct_event(
            payload,
            signature_header,
            settings.STRIPE_WEBHOOK_SECRET,
        )
    except ValueError as exc:
        logger.warning("Stripe webhook invalid payload: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Webhook ペイロードが不正です",
        ) from exc
    except stripe.SignatureVerificationError as exc:
        logger.warning("Stripe webhook signature verification failed")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Webhook 署名の検証に失敗しました",
        ) from exc
