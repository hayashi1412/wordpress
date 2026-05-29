"""WordPress メディアライブラリへのアップロード（JWT 認証）"""



from __future__ import annotations



import logging

from dataclasses import dataclass

from urllib.parse import quote



import httpx

from fastapi import HTTPException, status



from app.utils.http_debug import (

    log_http_response,

    media_upload_http_status_to_detail,

    parse_error_message,

)



logger = logging.getLogger(__name__)



MAX_FILE_BYTES = 50 * 1024 * 1024  # 50MB（アプリ側上限。サーバー上限は別）



IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}

VIDEO_TYPES = {"video/mp4", "video/webm", "video/quicktime", "video/x-msvideo"}





@dataclass

class MediaUploadResult:

    """WordPress /wp-json/wp/v2/media のアップロード結果"""



    id: int

    url: str

    mime_type: str



    @property

    def is_image(self) -> bool:

        return self.mime_type in IMAGE_TYPES or self.mime_type.startswith("image/")



    @property

    def is_video(self) -> bool:

        return self.mime_type in VIDEO_TYPES or self.mime_type.startswith("video/")





class WordPressMediaClient:

    def __init__(self, base_url: str, verify_ssl: bool = True, timeout: float = 120.0):

        self.base_url = base_url.rstrip("/")

        self.verify_ssl = verify_ssl

        self.timeout = timeout



    def upload(self, token: str, file_bytes: bytes, filename: str, content_type: str) -> MediaUploadResult:

        file_size = len(file_bytes)

        size_mb = file_size / (1024 * 1024)



        logger.info(

            "WordPress media upload start: url=%s/wp-json/wp/v2/media filename=%s "

            "content_type=%s size=%.2fMB",

            self.base_url,

            filename,

            content_type,

            size_mb,

        )

        print(

            f"[出品デバッグ] メディアアップロード開始: {self.base_url}/wp-json/wp/v2/media "

            f"file={filename} type={content_type} size={size_mb:.2f}MB",

            flush=True,

        )



        if file_size > MAX_FILE_BYTES:

            msg = (

                f"ファイルサイズは {MAX_FILE_BYTES // (1024*1024)}MB 以下にしてください "

                f"（現在 {size_mb:.1f}MB）"

            )

            logger.error("Media rejected (app limit): %s", msg)

            print(f"[出品デバッグ] {msg}", flush=True)

            raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail=msg)



        safe_name = quote(filename)

        url = f"{self.base_url}/wp-json/wp/v2/media"

        headers = {

            "Authorization": f"Bearer {token}",

            "Content-Disposition": f'attachment; filename="{safe_name}"',

            "Content-Type": content_type or "application/octet-stream",

        }



        try:

            with httpx.Client(timeout=self.timeout, verify=self.verify_ssl) as client:

                response = client.post(url, content=file_bytes, headers=headers)

        except httpx.TimeoutException as exc:

            logger.exception("WordPress media upload timeout")

            print(f"[出品デバッグ] メディアアップロード タイムアウト: {exc}", flush=True)

            raise HTTPException(

                status_code=status.HTTP_504_GATEWAY_TIMEOUT,

                detail=(

                    f"WordPress への接続がタイムアウトしました（{size_mb:.1f}MB）。 "

                    "動画を短く・軽くするか、サーバーの max_execution_time を確認してください。"

                ),

            ) from exc

        except httpx.RequestError as exc:

            logger.exception("WordPress media upload network error")

            print(f"[出品デバッグ] メディアアップロード ネットワークエラー: {exc}", flush=True)

            raise HTTPException(

                status_code=status.HTTP_502_BAD_GATEWAY,

                detail=f"WordPress に接続できませんでした: {exc}",

            ) from exc



        log_http_response(

            "WordPress メディアアップロード",

            response,

            request_url=url,

            extra={

                "filename": filename,

                "content_type": content_type,

                "file_size_mb": f"{size_mb:.2f}",

            },

        )



        if response.status_code >= 400:

            http_status, detail = media_upload_http_status_to_detail(

                response.status_code,

                response.text,

                file_size_bytes=file_size,

                filename=filename,

            )

            logger.error(

                "WordPress media upload failed: status=%s detail=%s raw=%s",

                response.status_code,

                detail,

                parse_error_message(response),

            )

            raise HTTPException(status_code=http_status, detail=detail)



        try:

            data = response.json()

        except ValueError as exc:

            logger.error("WordPress media invalid JSON: %s", response.text[:500])

            raise HTTPException(

                status_code=status.HTTP_502_BAD_GATEWAY,

                detail="WordPress から不正な JSON が返されました（メディア登録の成否不明）",

            ) from exc



        media_id = data.get("id")

        source_url = data.get("source_url") or (data.get("guid") or {}).get("rendered")

        mime_type = data.get("mime_type") or content_type



        if not media_id or not source_url:

            logger.error("WordPress media missing id/url in response: %s", data)

            print(f"[出品デバッグ] メディアID/URL未取得: {data}", flush=True)

            raise HTTPException(

                status_code=status.HTTP_502_BAD_GATEWAY,

                detail="アップロード後のメディア ID / URL を取得できませんでした",

            )



        logger.info("WordPress media upload OK: id=%s url=%s", media_id, source_url)

        print(f"[出品デバッグ] メディアアップロード成功: id={media_id} url={source_url}", flush=True)



        return MediaUploadResult(

            id=int(media_id),

            url=str(source_url),

            mime_type=str(mime_type),

        )


