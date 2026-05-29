"""決済まわりの設定確認（デバッグ用）"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.core.config import settings

router = APIRouter()


@router.get("/checkout/status")
def checkout_status() -> dict:
    """
    Stripe / WooCommerce の設定状態を返します（秘密鍵の値は含みません）。
    DEBUG=true のときのみ利用可能。
    """
    if not settings.DEBUG:
        raise HTTPException(status_code=403, detail="DEBUG=true のときのみ利用できます")

    key = settings.STRIPE_SECRET_KEY.strip()
    if not key:
        stripe_hint = "unset"
    elif key.startswith("sk_test_") or key.startswith("sk_live_"):
        stripe_hint = f"ok ({key[:12]}...)"
    else:
        stripe_hint = f"invalid prefix ({key[:4]}...) — use sk_test_ or sk_live_"

    return {
        "stripe_configured": settings.stripe_configured,
        "stripe_key_format": stripe_hint,
        "woocommerce_configured": settings.woocommerce_configured,
        "woocommerce_url": settings.WOOCOMMERCE_URL or None,
        "currency": settings.STRIPE_CURRENCY,
    }
