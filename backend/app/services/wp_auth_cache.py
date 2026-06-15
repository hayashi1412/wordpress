"""WordPress JWT 検証結果の短期キャッシュ（リクエスト毎の WP 往復を削減）"""

from __future__ import annotations

import hashlib
import time
from dataclasses import dataclass

_CACHE: dict[str, "_CachedAuth"] = {}
TTL_SECONDS = 300


@dataclass(frozen=True)
class _CachedAuth:
    user_id: int
    expires_at: float


def _cache_key(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def get_cached_user_id(token: str) -> int | None:
    entry = _CACHE.get(_cache_key(token))
    if not entry:
        return None
    if time.time() >= entry.expires_at:
        _CACHE.pop(_cache_key(token), None)
        return None
    return entry.user_id


def set_cached_user_id(token: str, user_id: int) -> None:
    if user_id <= 0:
        return
    _CACHE[_cache_key(token)] = _CachedAuth(
        user_id=user_id,
        expires_at=time.time() + TTL_SECONDS,
    )


def invalidate_token(token: str) -> None:
    _CACHE.pop(_cache_key(token), None)
