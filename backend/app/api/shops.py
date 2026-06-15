"""ショップ（出品者）API — /api/shops"""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps_wp import get_wp_user_id_optional, get_wp_user_id_required
from app.core.database import get_db
from app.schemas.feed import ShopItem
from app.schemas.shop_dm import SendShopDmRequest, ShopDmMessage, ShopDmThread
from app.schemas.shop_follow import ShopFollowStatus
from app.services.product_catalog import catalog
from app.services.shop_dm_service import get_thread, send_message
from app.services.shop_follow_service import follow_shop, get_follow_status, unfollow_shop

router = APIRouter()


@router.get("", response_model=list[ShopItem])
def list_shops(db: Session = Depends(get_db)) -> list[ShopItem]:
    """掲載商品からショップ一覧を構築して返す"""
    return catalog.list_shops(db)


@router.get("/{shop_id}/follow", response_model=ShopFollowStatus)
def get_shop_follow_status(
    shop_id: int,
    db: Session = Depends(get_db),
    follower_user_id: int | None = Depends(get_wp_user_id_optional),
) -> ShopFollowStatus:
    """フォロワー数と、ログイン時は自分のフォロー状態を返す"""
    if shop_id < 1:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid shop id")
    shop = catalog.get_shop(db, shop_id)
    if not shop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Shop not found: {shop_id}",
        )
    return get_follow_status(db, shop_id, follower_user_id)


@router.post("/{shop_id}/follow", response_model=ShopFollowStatus)
def post_shop_follow(
    shop_id: int,
    db: Session = Depends(get_db),
    follower_user_id: int = Depends(get_wp_user_id_required),
) -> ShopFollowStatus:
    """ショップをフォローする"""
    if shop_id < 1:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid shop id")
    shop = catalog.get_shop(db, shop_id)
    if not shop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Shop not found: {shop_id}",
        )
    return follow_shop(db, shop_id, follower_user_id)


@router.delete("/{shop_id}/follow", response_model=ShopFollowStatus)
def delete_shop_follow(
    shop_id: int,
    db: Session = Depends(get_db),
    follower_user_id: int = Depends(get_wp_user_id_required),
) -> ShopFollowStatus:
    """ショップのフォローを解除する"""
    if shop_id < 1:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid shop id")
    return unfollow_shop(db, shop_id, follower_user_id)


@router.get("/{shop_id}/dm", response_model=ShopDmThread)
def get_shop_dm_thread(
    shop_id: int,
    db: Session = Depends(get_db),
    viewer_user_id: int = Depends(get_wp_user_id_required),
    buyer_user_id: int | None = Query(default=None, ge=1),
) -> ShopDmThread:
    """購入者↔出品者の DM スレッドを取得（なければ作成）"""
    return get_thread(db, shop_id, viewer_user_id, buyer_user_id)


@router.post("/{shop_id}/dm", response_model=ShopDmMessage)
def post_shop_dm_message(
    shop_id: int,
    payload: SendShopDmRequest,
    db: Session = Depends(get_db),
    viewer_user_id: int = Depends(get_wp_user_id_required),
    buyer_user_id: int | None = Query(default=None, ge=1),
) -> ShopDmMessage:
    """DM を送信（購入者または出品者）"""
    return send_message(db, shop_id, viewer_user_id, payload, buyer_user_id)


@router.get("/{shop_id}", response_model=ShopItem)
def get_shop(shop_id: int, db: Session = Depends(get_db)) -> ShopItem:
    """
    shop_id に対応するショップ情報を返す。
    商品データ（WooCommerce 等）と WordPress ユーザープロフィールを参照する。
    """
    shop = catalog.get_shop(db, shop_id)
    if not shop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Shop not found: {shop_id}",
        )
    return shop
