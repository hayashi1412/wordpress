"""HTTP レスポンスのデバッグログとエラーメッセージ抽出"""

from __future__ import annotations

import json
import logging
from typing import Any

import httpx
from fastapi import status

logger = logging.getLogger(__name__)

# コンソールにも必ず出す（uvicorn のログ設定に依存しない）
_PRINT_PREFIX = "[出品デバッグ]"


def _print_debug(message: str) -> None:
    print(f"{_PRINT_PREFIX} {message}", flush=True)


def truncate_text(text: str | None, max_len: int = 2000) -> str:
    if not text:
        return "(empty body)"
    if len(text) <= max_len:
        return text
    return f"{text[:max_len]}…(truncated, total {len(text)} chars)"


def parse_error_message(response: httpx.Response) -> str:
    """WordPress / WooCommerce の JSON エラーから人間可読メッセージを抽出"""
    text = response.text or ""
    if not text.strip():
        return f"HTTP {response.status_code}（レスポンス本文なし）"

    try:
        body = response.json()
    except (json.JSONDecodeError, ValueError):
        return truncate_text(text, 800)

    if isinstance(body, dict):
        if body.get("message"):
            return str(body["message"])
        if body.get("code"):
            code = str(body["code"])
            extra = body.get("data")
            if isinstance(extra, dict) and extra.get("status"):
                return f"{code} (status {extra['status']})"
            return code

    if isinstance(body, list) and body:
        first = body[0]
        if isinstance(first, dict) and first.get("message"):
            return str(first["message"])

    return truncate_text(text, 800)


def log_http_response(
    stage: str,
    response: httpx.Response,
    *,
    request_url: str | None = None,
    extra: dict[str, Any] | None = None,
) -> None:
    """ステータスコードと response.text を logger + print で出力"""
    url = request_url or str(response.request.url) if response.request else "?"
    status = response.status_code
    body_preview = truncate_text(response.text, 2000)
    err_msg = parse_error_message(response) if status >= 400 else ""

    lines = [
        f"=== {stage} ===",
        f"URL: {url}",
        f"Status: {status}",
    ]
    if extra:
        for key, val in extra.items():
            lines.append(f"{key}: {val}")
    lines.append(f"Response body: {body_preview}")
    if err_msg and status >= 400:
        lines.append(f"Parsed error: {err_msg}")

    block = "\n".join(lines)
    if status >= 400:
        logger.error("%s", block)
        _print_debug(block)
    else:
        logger.info("%s", block)
        _print_debug(block)


def media_upload_http_status_to_detail(
    status_code: int,
    response_text: str,
    *,
    file_size_bytes: int,
    filename: str,
) -> tuple[int, str]:
    """
    WordPress メディアアップロード失敗時の (HTTPステータス, detail文字列) を返す。
    フロントへそのまま HTTPException.detail に渡す。
    """
    parsed = parse_error_message(
        httpx.Response(status_code=status_code, text=response_text)
    )
    size_mb = file_size_bytes / (1024 * 1024)

    if status_code == 413:
        return (
            status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            f"ファイルが大きすぎます（{size_mb:.1f}MB）。サーバーの upload_max_filesize / post_max_size を確認してください。",
        )
    if status_code in (500, 502, 503, 504):
        hint = "レンタルサーバーの容量・タイムアウト制限の可能性があります。"
        if size_mb > 8:
            hint += f" 動画は {size_mb:.1f}MB と大きいです。圧縮するか、サーバー上限を引き上げてください。"
        return (
            status.HTTP_502_BAD_GATEWAY,
            f"WordPress メディアアップロードでサーバーエラー (HTTP {status_code}): {parsed}. {hint}",
        )
    if status_code == 401:
        return (
            status.HTTP_401_UNAUTHORIZED,
            f"WordPress メディアアップロードの認証に失敗しました: {parsed}",
        )
    if status_code == 403:
        return (
            status.HTTP_403_FORBIDDEN,
            f"メディアのアップロード権限がありません: {parsed}",
        )

    return (
        status.HTTP_502_BAD_GATEWAY,
        f"WordPress メディアアップロードに失敗しました (HTTP {status_code}): {parsed} [file={filename}, size={size_mb:.2f}MB]",
    )
