"""Unicode / 絵文字の文字化け切り分け用ログ"""

from __future__ import annotations

import json
import logging
from typing import Any

from app.core.config import settings

logger = logging.getLogger(__name__)


def _codepoints(text: str, limit: int = 12) -> list[str]:
    return [f"U+{ord(c):04X}" for c in text[:limit]]


def log_unicode_sample(stage: str, text: str | None, *, product_id: int | None = None) -> None:
    """
    取得〜JSON 化の各段階で文字列が化けていないか DEBUG ログに出す。
    product_id があれば追跡しやすくする。
    """
    if not settings.DEBUG or not text:
        return

    prefix = f"[unicode-debug] stage={stage}"
    if product_id is not None:
        prefix += f" product_id={product_id}"

    logger.debug(
        "%s len=%d repr=%r codepoints=%s",
        prefix,
        len(text),
        text[:120],
        _codepoints(text),
    )


def log_unicode_json_stage(stage: str, payload: Any) -> None:
    """JSON シリアライズ直前/直後のサンプル（商品名）をログ"""
    if not settings.DEBUG:
        return

    name: str | None = None
    product_id: int | None = None

    if isinstance(payload, dict):
        items = payload.get("items")
        if isinstance(items, list) and items:
            first = items[0]
            if isinstance(first, dict):
                name = first.get("name")
                product_id = first.get("id")
        elif payload.get("name"):
            name = str(payload["name"])
            product_id = payload.get("id")

    if not name:
        return

    serialized = json.dumps(payload, ensure_ascii=False)
    log_unicode_sample(f"{stage}:before_json", name, product_id=product_id)
    if product_id is not None and f'"id":{product_id}' in serialized.replace(" ", ""):
        idx = serialized.find('"name"')
        snippet = serialized[idx : idx + 160] if idx >= 0 else serialized[:160]
        logger.debug(
            "[unicode-debug] stage=%s json_snippet=%r ensure_ascii=False",
            stage,
            snippet,
        )
