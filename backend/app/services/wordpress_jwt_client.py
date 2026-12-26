"""WordPress JWT Authentication for WP REST API (tmeister) クライアント"""

from __future__ import annotations

import logging
from typing import Any

import httpx
from fastapi import HTTPException, status

logger = logging.getLogger(__name__)

_CLIENTS: dict[tuple[str, bool, float], httpx.Client] = {}


def _get_shared_client(base_url: str, *, verify_ssl: bool, timeout: float) -> httpx.Client:
    key = (base_url, verify_ssl, timeout)
    client = _CLIENTS.get(key)
    if client is None or client.is_closed:
        client = httpx.Client(
            timeout=timeout,
            verify=verify_ssl,
            limits=httpx.Limits(max_keepalive_connections=4, max_connections=8),
        )
        _CLIENTS[key] = client
    return client


class WordPressJWTClient:
    """https://github.com/Tmeister/wp-api-jwt-auth と通信"""

    def __init__(self, base_url: str, verify_ssl: bool = True, timeout: float = 15.0):
        self.base_url = base_url.rstrip("/")
        self.verify_ssl = verify_ssl
        self.timeout = timeout

    def _client(self) -> httpx.Client:
        return _get_shared_client(
            self.base_url,
            verify_ssl=self.verify_ssl,
            timeout=self.timeout,
        )

    def _token_url(self) -> str:
        return f"{self.base_url}/wp-json/jwt-auth/v1/token"

    def _validate_url(self) -> str:
        return f"{self.base_url}/wp-json/jwt-auth/v1/token/validate"

    def _post_token(
        self,
        username: str,
        password: str,
        *,
        as_json: bool,
    ) -> httpx.Response:
        headers = {"Accept": "application/json"}
        try:
            if as_json:
                return self._client().post(
                    self._token_url(),
                    json={"username": username, "password": password},
                    headers={**headers, "Content-Type": "application/json"},
                    follow_redirects=False,
                )
            return self._client().post(
                self._token_url(),
                data={"username": username, "password": password},
                headers=headers,
                follow_redirects=False,
            )
        except httpx.RequestError as exc:
            logger.exception("WordPress JWT request failed")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"WordPress への接続に失敗しました: {exc}",
            ) from exc

    def _parse_token_response(self, response: httpx.Response) -> dict[str, Any]:
        if response.status_code in {301, 302, 303, 307, 308}:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="メールアドレスまたはパスワードが正しくありません",
            )

        if response.status_code >= 400:
            detail = self._extract_error_message(response)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=detail,
            )

        try:
            data = response.json()
        except ValueError as exc:
            logger.warning(
                "WordPress JWT login returned non-JSON (status=%s, body=%r)",
                response.status_code,
                (response.text or "")[:200],
            )
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="WordPress からの応答を解析できませんでした",
            ) from exc

        if not isinstance(data, dict) or not data.get("token"):
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="WordPress からトークンを取得できませんでした",
            )
        return data

    def authenticate(self, username: str, password: str) -> dict[str, Any]:
        """
        WordPress でログインし JWT を取得する。
        username にはメールアドレスも指定可能（WP の wp_authenticate 仕様）。
        """
        last_error: HTTPException | None = None
        for as_json in (True, False):
            response = self._post_token(username, password, as_json=as_json)
            try:
                return self._parse_token_response(response)
            except HTTPException as exc:
                last_error = exc
                if exc.status_code != status.HTTP_401_UNAUTHORIZED:
                    raise
        if last_error is not None:
            raise last_error
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="認証に失敗しました",
        )

    def validate_token(self, token: str) -> dict[str, Any]:
        try:
            response = self._client().post(
                self._validate_url(),
                headers={
                    "Authorization": f"Bearer {token}",
                    "Accept": "application/json",
                },
                follow_redirects=False,
            )
        except httpx.RequestError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"WordPress への接続に失敗しました: {exc}",
            ) from exc

        if response.status_code in {301, 302, 303, 307, 308}:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="ログインの有効期限が切れました。再度ログインしてください。",
            )

        if response.status_code >= 400:
            detail = self._extract_error_message(response)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=detail,
            )
        return response.json() if response.content else {"code": "jwt_auth_valid_token"}

    def get_current_user(self, token: str) -> dict[str, Any]:
        """JWT で認証済みユーザーの情報（roles 含む）を取得"""
        headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}
        response: httpx.Response | None = None
        for context in ("edit", "view"):
            url = f"{self.base_url}/wp-json/wp/v2/users/me?context={context}"
            try:
                response = self._client().get(
                    url,
                    headers=headers,
                    follow_redirects=False,
                )
            except httpx.RequestError as exc:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"WordPress ユーザー情報の取得に失敗しました: {exc}",
                ) from exc

            if response.status_code in {301, 302, 303, 307, 308}:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="ログインの有効期限が切れました。再度ログインしてください。",
                )

            if response.status_code == 403 and context == "edit":
                # subscriber / customer など edit_posts 権限がない一般ユーザー向けフォールバック
                continue
            break

        assert response is not None
        if response.status_code >= 400:
            detail = self._extract_error_message(response)
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=detail)

        data = response.json()
        if not isinstance(data, dict):
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="ユーザー情報の形式が不正です",
            )
        return data

    @staticmethod
    def require_upload_role(user: dict[str, Any], allowed: set[str]) -> None:
        roles = set(user.get("roles") or [])
        if not roles & allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="出品権限がありません（管理者またはショップ管理者のみ）",
            )

    @staticmethod
    def _extract_error_message(response: httpx.Response) -> str:
        try:
            body = response.json()
        except ValueError:
            return response.text or "認証に失敗しました"

        if isinstance(body, dict):
            if "message" in body:
                return str(body["message"])
            if "code" in body:
                return str(body["code"])

        if isinstance(body, list) and body:
            first = body[0]
            if isinstance(first, dict) and first.get("message"):
                return str(first["message"])

        return "認証に失敗しました"
