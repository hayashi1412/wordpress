"""

商品出品 API



POST /api/products/upload

  multipart/form-data: title, price, description, file（画像または動画）



処理フロー:

  1. JWT でログインユーザーを検証（一般登録ユーザーを含むログイン済みユーザー）

  2. ファイルを WordPress メディア (/wp-json/wp/v2/media) へアップロード

  3. WooCommerce REST API (/wp-json/wc/v3/products) で商品を登録

"""



from __future__ import annotations



import logging

import time

import traceback



import httpx

from fastapi import APIRouter, File, Form, Header, HTTPException, UploadFile, status



from app.core.config import settings

from app.schemas.product_upload import (
    MyListingDraft,
    ProductDeleteResponse,
    ProductUploadResponse,
    WCCategoryItem,
    WCTagItem,
)

from app.services.product_catalog import catalog

from app.services.woocommerce_client import WooCommerceClient, _extract_video_url, _meta_value, _parse_shipping_fee

from app.services.wordpress_jwt_client import WordPressJWTClient

from app.services.wordpress_media_client import IMAGE_TYPES, VIDEO_TYPES, WordPressMediaClient



logger = logging.getLogger(__name__)



router = APIRouter()



MAX_UPLOAD_FILES = 10

_TAXONOMY_CACHE_TTL_SECONDS = 300.0
_categories_cache: tuple[float, list[WCCategoryItem]] | None = None
_tags_cache: tuple[float, list[WCTagItem]] | None = None


def _require_authenticated_vendor_id(wp_user: dict) -> int:
    vendor_id = _vendor_id_from_wp_user(wp_user)
    if vendor_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="ユーザー情報を確認できませんでした。再度ログインしてください。",
        )
    return vendor_id


def _vendor_id_from_wp_user(wp_user: dict) -> int:
    try:
        return int(wp_user.get("id") or 0)
    except (TypeError, ValueError):
        return 0


def _assert_vendor_owns_product(wc: WooCommerceClient, product_id: int, vendor_user_id: int) -> dict:
    if product_id < 1:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid product id")
    try:
        owner_id = wc.get_product_vendor_id(product_id)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"商品の確認に失敗しました: {exc}",
        ) from exc
    if owner_id != vendor_user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="この商品を編集する権限がありません",
        )
    return wc.get_product_raw(product_id)


def _pick_leaf_category_id(categories: list[dict]) -> int | None:
    if not categories:
        return None
    parent_ids = {
        int(c["parent"])
        for c in categories
        if isinstance(c, dict) and c.get("parent") is not None
    }
    for cat in categories:
        if not isinstance(cat, dict) or cat.get("id") is None:
            continue
        cat_id = int(cat["id"])
        if cat_id not in parent_ids:
            return cat_id
    try:
        return int(categories[0]["id"])
    except (KeyError, TypeError, ValueError):
        return None


def _copy_media_from_wc_product(
    data: dict,
) -> tuple[list[dict], str | None, int | None, str | None, int | None]:
    gallery: list[dict] = []
    for img in data.get("images") or []:
        if not isinstance(img, dict):
            continue
        src = img.get("src")
        if not src:
            continue
        entry: dict = {"src": str(src)}
        raw_id = img.get("id")
        if raw_id is not None:
            try:
                entry["id"] = int(raw_id)
            except (TypeError, ValueError):
                pass
        gallery.append(entry)

    image_url = gallery[0]["src"] if gallery else None
    image_id = gallery[0].get("id") if gallery else None
    video_url = _extract_video_url(data)
    video_media_id = None
    meta = data.get("meta_data") or []
    raw_vid = _meta_value(meta, "_video_media_id")
    if raw_vid:
        try:
            video_media_id = int(raw_vid)
        except (TypeError, ValueError):
            pass
    return gallery, image_url, image_id, video_url, video_media_id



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





@router.get("/product-categories", response_model=list[WCCategoryItem])
def list_product_categories() -> list[WCCategoryItem]:
    """WooCommerce 商品カテゴリー一覧（parent 付き・出品フォーム用）"""
    global _categories_cache
    now = time.time()
    if _categories_cache and now < _categories_cache[0]:
        return _categories_cache[1]
    wc = _get_wc_client()
    rows = wc.fetch_all_product_categories()
    items: list[WCCategoryItem] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        name = (row.get("name") or "").strip()
        if not name:
            continue
        slug = (row.get("slug") or "").strip()
        if slug == "uncategorized":
            continue
        try:
            cat_id = int(row["id"])
        except (KeyError, TypeError, ValueError):
            continue
        parent = int(row.get("parent") or 0)
        count = int(row.get("count") or 0)
        items.append(
            WCCategoryItem(
                id=cat_id,
                name=name,
                slug=slug,
                parent=parent,
                count=count,
            )
        )
    _categories_cache = (now + _TAXONOMY_CACHE_TTL_SECONDS, items)
    return items


@router.get("/product-tags", response_model=list[WCTagItem])
def list_product_tags() -> list[WCTagItem]:
    """WooCommerce 商品タグ一覧（出品フォーム用オートコンプリート）"""
    global _tags_cache
    now = time.time()
    if _tags_cache and now < _tags_cache[0]:
        return _tags_cache[1]
    wc = _get_wc_client()
    rows = wc.fetch_all_product_tags(max_pages=10)
    items: list[WCTagItem] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        name = (row.get("name") or "").strip()
        if not name:
            continue
        slug = (row.get("slug") or "").strip()
        try:
            tag_id = int(row["id"])
        except (KeyError, TypeError, ValueError):
            continue
        count = int(row.get("count") or 0)
        items.append(
            WCTagItem(
                id=tag_id,
                name=name,
                slug=slug or name,
                count=count,
            )
        )
    _tags_cache = (now + _TAXONOMY_CACHE_TTL_SECONDS, items)
    return items


@router.get("/products/mine/{product_id}", response_model=MyListingDraft)
def get_my_listing_draft(
    product_id: int,
    authorization: str | None = Header(default=None),
) -> MyListingDraft:
    """出品フォーム再編集用に自分の商品（下書き含む）を取得"""
    token = _extract_bearer(authorization)
    jwt_client = WordPressJWTClient(
        base_url=settings.wordpress_url,
        verify_ssl=settings.WOOCOMMERCE_VERIFY_SSL,
    )
    jwt_client.validate_token(token)
    wp_user = jwt_client.get_current_user(token)
    vendor_id = _require_authenticated_vendor_id(wp_user)
    wc = _get_wc_client()
    data = _assert_vendor_owns_product(wc, product_id, vendor_id)

    from app.services.feed_mapper import normalize_product_description
    from app.services.woocommerce_client import _wc_html_field

    desc = normalize_product_description(_wc_html_field(data.get("description"))) or ""
    price_raw = data.get("price") or data.get("regular_price") or "0"
    try:
        price = int(float(str(price_raw).replace(",", "")))
    except (ValueError, TypeError):
        price = 0

    categories = [c for c in data.get("categories") or [] if isinstance(c, dict)]
    tags = [
        str(t.get("name") or "").strip()
        for t in data.get("tags") or []
        if isinstance(t, dict) and t.get("name")
    ]
    image_urls = [
        str(img["src"]).strip()
        for img in data.get("images") or []
        if isinstance(img, dict) and img.get("src")
    ]
    meta = data.get("meta_data") or []
    shipping_fee = _parse_shipping_fee(meta)
    return MyListingDraft(
        product_id=product_id,
        title=(data.get("name") or "").strip() or "無題の下書き",
        price=price,
        shipping_fee=shipping_fee,
        description=desc,
        category_id=_pick_leaf_category_id(categories),
        tags=tags,
        status=(data.get("status") or "draft").strip(),
        image_urls=image_urls,
    )


@router.delete("/products/mine/{product_id}", response_model=ProductDeleteResponse)
def delete_my_listing(
    product_id: int,
    authorization: str | None = Header(default=None),
) -> ProductDeleteResponse:
    """自分の出品（下書き・公開済み）を削除"""
    token = _extract_bearer(authorization)
    jwt_client = WordPressJWTClient(
        base_url=settings.wordpress_url,
        verify_ssl=settings.WOOCOMMERCE_VERIFY_SSL,
    )
    jwt_client.validate_token(token)
    wp_user = jwt_client.get_current_user(token)
    vendor_id = _require_authenticated_vendor_id(wp_user)
    wc = _get_wc_client()
    _assert_vendor_owns_product(wc, product_id, vendor_id)

    try:
        wc.delete_product(product_id, force=True)
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("WooCommerce product delete failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"商品の削除に失敗しました: {exc}",
        ) from exc

    catalog.invalidate_cache()
    return ProductDeleteResponse(product_id=product_id, message="商品を削除しました")


@router.post("/products/upload", response_model=ProductUploadResponse)

async def upload_product(

    title: str = Form(default="", max_length=200),

    price: int = Form(default=0, ge=0),

    shipping_fee: int = Form(default=0, ge=0),

    description: str = Form(default=""),

    category_id: int | None = Form(default=None),

    tags: str | None = Form(default=None),

    status: str = Form(default="publish"),

    product_id: int | None = Form(default=None),

    copy_from_product_id: int | None = Form(default=None),

    file: UploadFile | None = File(None),

    files: list[UploadFile] = File(default=[]),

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

        vendor_user_id = _require_authenticated_vendor_id(wp_user)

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

    listing_status = (status or "publish").strip().lower()
    if listing_status not in ("publish", "draft"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="status は publish または draft を指定してください",
        )
    is_draft = listing_status == "draft"
    title_clean = title.strip()
    description_clean = description.strip()

    if is_draft:
        if not title_clean and not description_clean and not (file and file.filename) and not files:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="下書き保存する内容を入力してください",
            )
        if not title_clean:
            title_clean = "無題の下書き"
        if not description_clean:
            description_clean = " "
    else:
        if not title_clean or not description_clean or price <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="商品名・価格・説明を入力してください",
            )
        if category_id is None or category_id < 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="カテゴリーを選択してください",
            )

    # vendor_user_id は上で検証済み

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

    gallery_images: list[dict] = []



    upload_files: list[UploadFile] = []

    if file and file.filename:

        upload_files.append(file)

    for item in files:

        if item.filename:

            upload_files.append(item)



    if len(upload_files) > MAX_UPLOAD_FILES:

        raise HTTPException(

            status_code=status.HTTP_400_BAD_REQUEST,

            detail=f"アップロードできるファイルは最大 {MAX_UPLOAD_FILES} 件までです",

        )



    # --- ステップ1: WordPress メディアへアップロード ---

    for upload_file in upload_files:

        content_type = upload_file.content_type or "application/octet-stream"

        _validate_file_type(content_type)



        try:

            file_bytes = await upload_file.read()

        except Exception as exc:

            logger.exception("Failed to read uploaded file")

            raise HTTPException(

                status_code=status.HTTP_400_BAD_REQUEST,

                detail=f"アップロードファイルの読み込みに失敗しました: {exc}",

            ) from exc



        print(

            f"[出品デバッグ] ステップ1 開始: メディアアップロード filename={upload_file.filename} "

            f"bytes={len(file_bytes)}",

            flush=True,

        )



        try:

            media = media_client.upload(token, file_bytes, upload_file.filename, content_type)

        except HTTPException:

            raise

        except Exception as exc:

            logger.exception("Unexpected media upload error")

            print(f"[出品デバッグ] メディア未処理例外: {exc}\n{traceback.format_exc()}", flush=True)

            raise HTTPException(

                status_code=status.HTTP_502_BAD_GATEWAY,

                detail=f"メディアアップロード中に予期しないエラー: {exc}",

            ) from exc



        if uploaded_media_id is None:

            uploaded_media_id = media.id

            uploaded_media_url = media.url



        if media.is_image:

            image_entry: dict = {}

            if media.id:

                image_entry["id"] = media.id

            if media.url:

                image_entry["src"] = media.url

            gallery_images.append(image_entry)

            if image_id is None:

                image_id = media.id

                image_url = media.url

        elif media.is_video:

            if video_url is None:

                video_url = media.url

                video_media_id = media.id

        else:

            image_entry = {}

            if media.id:

                image_entry["id"] = media.id

            if media.url:

                image_entry["src"] = media.url

            gallery_images.append(image_entry)

            if image_id is None:

                image_id = media.id

                image_url = media.url



        print(

            f"[出品デバッグ] ステップ1 完了: media_id={media.id} "

            f"is_video={media.is_video}",

            flush=True,

        )



    if not upload_files:

        logger.warning("Upload without file — product will be created without media")

        print("[出品デバッグ] ファイルなし — メディアスキップして商品のみ登録", flush=True)



    # --- ステップ2: WooCommerce へ商品登録 ---

    wc = _get_wc_client()

    print("[出品デバッグ] ステップ2 開始: WooCommerce 商品登録", flush=True)

    if (
        not (product_id and product_id > 0)
        and copy_from_product_id
        and copy_from_product_id > 0
        and not gallery_images
    ):
        source_data = _assert_vendor_owns_product(wc, copy_from_product_id, vendor_user_id)
        (
            gallery_images,
            image_url,
            image_id,
            video_url,
            video_media_id,
        ) = _copy_media_from_wc_product(source_data)
        print(
            f"[出品デバッグ] 複製元 product_id={copy_from_product_id} "
            f"images={len(gallery_images)} video={bool(video_url)}",
            flush=True,
        )

    tag_names = [
        t.strip()
        for t in (tags or "").replace("、", ",").split(",")
        if t.strip()
    ]

    try:
        was_update = product_id is not None and product_id > 0
        if was_update:
            _assert_vendor_owns_product(wc, product_id, vendor_user_id)
            created = wc.update_product(
                product_id,
                name=title_clean,
                price=price,
                description=description_clean,
                images=gallery_images or None,
                image_url=image_url if not gallery_images else None,
                image_id=image_id if not gallery_images else None,
                video_url=video_url,
                video_media_id=video_media_id,
                category_id=category_id,
                tag_names=tag_names or None,
                status=listing_status,
                replace_images=bool(upload_files),
                shipping_fee=max(shipping_fee, 0),
            )
        else:
            created = wc.create_product(
                name=title_clean,
                price=price,
                description=description_clean,
                images=gallery_images or None,
                image_url=image_url if not gallery_images else None,
                image_id=image_id if not gallery_images else None,
                video_url=video_url,
                video_media_id=video_media_id,
                vendor_user_id=vendor_user_id if vendor_user_id > 0 else None,
                category_id=category_id,
                tag_names=tag_names or None,
                status=listing_status,
                shipping_fee=max(shipping_fee, 0),
            )
    except HTTPException:
        raise
    except httpx.HTTPStatusError as exc:
        logger.exception("WooCommerce product save HTTPStatusError")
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
        logger.exception("WooCommerce product save failed")
        print(f"[出品デバッグ] WooCommerce 未処理例外: {exc}\n{traceback.format_exc()}", flush=True)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"商品の保存に失敗しました: {exc}",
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



    updating = was_update
    if is_draft:
        message = "下書きを保存しました"
    elif updating:
        message = "商品を更新しました"
    else:
        message = "商品を登録しました"

    return ProductUploadResponse(

        product_id=product_id,

        title=title_clean,

        status=listing_status,

        media_id=uploaded_media_id,

        media_url=uploaded_media_url,

        message=message,

    )


