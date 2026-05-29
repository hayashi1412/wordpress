"""

商品出品 API



POST /api/products/upload

  multipart/form-data: title, price, description, file（画像または動画）



処理フロー:

  1. JWT でログインユーザーを検証（管理者 / ショップ管理者のみ）

  2. ファイルを WordPress メディア (/wp-json/wp/v2/media) へアップロード

  3. WooCommerce REST API (/wp-json/wc/v3/products) で商品を登録

"""



from __future__ import annotations



import logging

import traceback



import httpx

from fastapi import APIRouter, File, Form, Header, HTTPException, UploadFile, status



from app.core.config import settings

from app.schemas.product_upload import ProductUploadResponse

from app.services.product_catalog import catalog

from app.services.woocommerce_client import WooCommerceClient

from app.services.wordpress_jwt_client import WordPressJWTClient

from app.services.wordpress_media_client import IMAGE_TYPES, VIDEO_TYPES, WordPressMediaClient



logger = logging.getLogger(__name__)



router = APIRouter()



ALLOWED_UPLOAD_ROLES = {"administrator", "shop_manager"}





def _extract_bearer(authorization: str | None) -> str:

    if not authorization or not authorization.lower().startswith("bearer "):

        raise HTTPException(

            status_code=status.HTTP_401_UNAUTHORIZED,

            detail="ログインが必要です（Authorization: Bearer <JWT>）",

        )

    return authorization.split(" ", 1)[1].strip()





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

        timeout=60.0,

    )





def _validate_file_type(content_type: str) -> None:

    if content_type in IMAGE_TYPES or content_type in VIDEO_TYPES:

        return

    if content_type.startswith("image/") or content_type.startswith("video/"):

        return

    raise HTTPException(

        status_code=status.HTTP_400_BAD_REQUEST,

        detail="file は画像（JPEG/PNG/WebP/GIF）または動画（MP4/WebM/MOV）にしてください",

    )





@router.post("/products/upload", response_model=ProductUploadResponse)

async def upload_product(

    title: str = Form(..., min_length=1, max_length=200),

    price: int = Form(..., gt=0),

    description: str = Form(..., min_length=1),

    file: UploadFile | None = File(None),

    authorization: str | None = Header(default=None),

) -> ProductUploadResponse:

    wp_url = settings.wordpress_url

    wc_url = settings.WOOCOMMERCE_URL or wp_url



    print(

        f"[出品デバッグ] === 出品リクエスト受信 === title={title!r} price={price} "

        f"has_file={bool(file and file.filename)} wordpress_url={wp_url} woocommerce_url={wc_url}",

        flush=True,

    )

    logger.info(

        "Upload request: title=%r price=%s has_file=%s wp_url=%s wc_url=%s",

        title,

        price,

        bool(file and file.filename),

        wp_url,

        wc_url,

    )



    token = _extract_bearer(authorization)



    jwt_client = WordPressJWTClient(

        base_url=wp_url,

        verify_ssl=settings.WOOCOMMERCE_VERIFY_SSL,

    )



    try:

        jwt_client.validate_token(token)

        wp_user = jwt_client.get_current_user(token)

        WordPressJWTClient.require_upload_role(wp_user, ALLOWED_UPLOAD_ROLES)

    except HTTPException:

        raise

    except Exception as exc:

        logger.exception("JWT / user validation failed")

        print(f"[出品デバッグ] 認証エラー: {exc}\n{traceback.format_exc()}", flush=True)

        raise HTTPException(

            status_code=status.HTTP_502_BAD_GATEWAY,

            detail=f"WordPress 認証の確認に失敗しました: {exc}",

        ) from exc



    logger.info(

        "Product upload by WP user id=%s roles=%s",

        wp_user.get("id"),

        wp_user.get("roles"),

    )

    print(

        f"[出品デバッグ] 認証OK user_id={wp_user.get('id')} roles={wp_user.get('roles')}",

        flush=True,

    )



    media_client = WordPressMediaClient(

        base_url=wp_url,

        verify_ssl=settings.WOOCOMMERCE_VERIFY_SSL,

    )



    image_url: str | None = None

    image_id: int | None = None

    video_url: str | None = None

    video_media_id: int | None = None

    uploaded_media_id: int | None = None

    uploaded_media_url: str | None = None



    # --- ステップ1: WordPress メディアへアップロード ---

    if file and file.filename:

        content_type = file.content_type or "application/octet-stream"

        _validate_file_type(content_type)

        try:

            file_bytes = await file.read()

        except Exception as exc:

            logger.exception("Failed to read uploaded file")

            raise HTTPException(

                status_code=status.HTTP_400_BAD_REQUEST,

                detail=f"アップロードファイルの読み込みに失敗しました: {exc}",

            ) from exc



        print(

            f"[出品デバッグ] ステップ1 開始: メディアアップロード filename={file.filename} "

            f"bytes={len(file_bytes)}",

            flush=True,

        )



        try:

            media = media_client.upload(token, file_bytes, file.filename, content_type)

        except HTTPException:

            raise

        except Exception as exc:

            logger.exception("Unexpected media upload error")

            print(f"[出品デバッグ] メディア未処理例外: {exc}\n{traceback.format_exc()}", flush=True)

            raise HTTPException(

                status_code=status.HTTP_502_BAD_GATEWAY,

                detail=f"メディアアップロード中に予期しないエラー: {exc}",

            ) from exc



        uploaded_media_id = media.id

        uploaded_media_url = media.url



        if media.is_image:

            image_id = media.id

            image_url = media.url

        elif media.is_video:

            video_url = media.url

            video_media_id = media.id

        else:

            image_url = media.url

            image_id = media.id



        print(

            f"[出品デバッグ] ステップ1 完了: media_id={uploaded_media_id} "

            f"is_video={media.is_video}",

            flush=True,

        )

    else:

        logger.warning("Upload without file — product will be created without media")

        print("[出品デバッグ] ファイルなし — メディアスキップして商品のみ登録", flush=True)



    # --- ステップ2: WooCommerce へ商品登録 ---

    wc = _get_wc_client()

    print("[出品デバッグ] ステップ2 開始: WooCommerce 商品登録", flush=True)



    try:

        created = wc.create_product(

            name=title.strip(),

            price=price,

            description=description.strip(),

            image_url=image_url,

            image_id=image_id,

            video_url=video_url,

            video_media_id=video_media_id,

        )

    except HTTPException:

        raise

    except httpx.HTTPStatusError as exc:

        logger.exception("WooCommerce product create HTTPStatusError")

        body = exc.response.text[:2000] if exc.response.text else str(exc)

        print(

            f"[出品デバッグ] WooCommerce HTTPStatusError status={exc.response.status_code} "

            f"body={body}",

            flush=True,

        )

        raise HTTPException(

            status_code=status.HTTP_502_BAD_GATEWAY,

            detail=f"WooCommerce への商品登録に失敗しました (HTTP {exc.response.status_code}): {body}",

        ) from exc

    except Exception as exc:

        logger.exception("WooCommerce product create failed")

        print(f"[出品デバッグ] WooCommerce 未処理例外: {exc}\n{traceback.format_exc()}", flush=True)

        raise HTTPException(

            status_code=status.HTTP_502_BAD_GATEWAY,

            detail=f"商品の作成に失敗しました: {exc}",

        ) from exc



    product_id = int(created.get("id") or 0)

    if product_id <= 0:

        logger.error("WooCommerce returned no product id: %s", created)

        print(f"[出品デバッグ] 商品IDが0 — レスポンス={created}", flush=True)

        raise HTTPException(

            status_code=status.HTTP_502_BAD_GATEWAY,

            detail="WooCommerce から商品 ID を取得できませんでした（登録が完了していない可能性）",

        )



    catalog.invalidate_cache()



    print(

        f"[出品デバッグ] === 出品成功 === product_id={product_id} media_id={uploaded_media_id}",

        flush=True,

    )

    logger.info("Upload success product_id=%s media_id=%s", product_id, uploaded_media_id)



    return ProductUploadResponse(

        product_id=product_id,

        title=title.strip(),

        media_id=uploaded_media_id,

        media_url=uploaded_media_url,

    )


