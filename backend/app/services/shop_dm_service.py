"""ショップ DM（購入者 ↔ 出品者）"""



from __future__ import annotations



from datetime import datetime



from fastapi import HTTPException, status

from sqlalchemy.orm import Session



from app.models.shop_dm import ShopConversation, ShopMessage

from app.schemas.shop_dm import ShopDmMessage, ShopDmThread, SendShopDmRequest

from app.services.product_catalog import catalog





def _get_or_create_conversation(

    db: Session, *, buyer_user_id: int, shop_id: int

) -> ShopConversation:

    row = (

        db.query(ShopConversation)

        .filter(

            ShopConversation.buyer_user_id == buyer_user_id,

            ShopConversation.shop_id == shop_id,

        )

        .first()

    )

    if row:

        return row

    row = ShopConversation(buyer_user_id=buyer_user_id, shop_id=shop_id)

    db.add(row)

    db.commit()

    db.refresh(row)

    return row





def _resolve_buyer_id(

    shop_id: int,

    viewer_user_id: int,

    buyer_user_id: int | None,

) -> int:

    if viewer_user_id == shop_id:

        if buyer_user_id is None or buyer_user_id <= 0:

            raise HTTPException(

                status_code=status.HTTP_400_BAD_REQUEST,

                detail="出品者は buyer_user_id クエリでスレッドを指定してください",

            )

        if buyer_user_id == shop_id:

            raise HTTPException(

                status_code=status.HTTP_400_BAD_REQUEST,

                detail="無効な buyer_user_id です",

            )

        return buyer_user_id



    if buyer_user_id is not None and buyer_user_id != viewer_user_id:

        raise HTTPException(

            status_code=status.HTTP_403_FORBIDDEN,

            detail="他ユーザーのスレッドにはアクセスできません",

        )

    return viewer_user_id





def get_thread(

    db: Session,

    shop_id: int,

    viewer_user_id: int,

    buyer_user_id: int | None = None,

) -> ShopDmThread:

    if shop_id <= 0:

        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid shop id")



    shop = catalog.get_shop(db, shop_id)

    if not shop:

        raise HTTPException(

            status_code=status.HTTP_404_NOT_FOUND,

            detail=f"Shop not found: {shop_id}",

        )



    if viewer_user_id == shop_id and buyer_user_id is None:

        raise HTTPException(

            status_code=status.HTTP_400_BAD_REQUEST,

            detail="自分のショップにはメッセージを送れません",

        )



    resolved_buyer = _resolve_buyer_id(shop_id, viewer_user_id, buyer_user_id)

    conversation = _get_or_create_conversation(

        db, buyer_user_id=resolved_buyer, shop_id=shop_id

    )

    messages = (

        db.query(ShopMessage)

        .filter(ShopMessage.conversation_id == conversation.id)

        .order_by(ShopMessage.created_at.asc())

        .all()

    )



    return ShopDmThread(

        conversation_id=conversation.id,

        shop_id=shop_id,

        shop_name=shop.name,

        buyer_user_id=resolved_buyer,

        viewer_user_id=viewer_user_id,

        messages=[

            ShopDmMessage(

                id=m.id,

                sender_user_id=m.sender_user_id,

                body=m.body,

                image_url=m.image_url,

                file_url=m.file_url,

                file_name=m.file_name,

                created_at=m.created_at,

                is_mine=m.sender_user_id == viewer_user_id,

            )

            for m in messages

        ],

    )





def send_message(

    db: Session,

    shop_id: int,

    viewer_user_id: int,

    payload: SendShopDmRequest,

    buyer_user_id: int | None = None,

    *,

    image_url: str | None = None,

    image_media_id: int | None = None,

    file_url: str | None = None,

    file_name: str | None = None,

    file_media_id: int | None = None,

) -> ShopDmMessage:

    thread = get_thread(db, shop_id, viewer_user_id, buyer_user_id)

    body = payload.body.strip()

    if not body and not image_url and not file_url:

        raise HTTPException(

            status_code=status.HTTP_400_BAD_REQUEST,

            detail="メッセージまたはファイルを入力してください",

        )



    if viewer_user_id not in (thread.buyer_user_id, shop_id):

        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")



    message = ShopMessage(

        conversation_id=thread.conversation_id,

        sender_user_id=viewer_user_id,

        body=body,

        image_url=image_url,

        image_media_id=image_media_id,

        file_url=file_url,

        file_name=file_name,

        file_media_id=file_media_id,

    )

    db.add(message)



    conversation = db.get(ShopConversation, thread.conversation_id)

    if conversation:

        conversation.updated_at = datetime.utcnow()



    db.commit()

    db.refresh(message)

    recipient_id = (
        thread.buyer_user_id if viewer_user_id == shop_id else shop_id
    )
    from app.services import notification_service

    if body:
        preview = body[:120]
    elif image_url:
        preview = "画像を送信しました"
    else:
        preview = f"ファイルを送信しました: {(file_name or '添付')[:80]}"

    notification_service.create_notification(
        db,
        user_id=recipient_id,
        type="shop_message",
        title="ショップからメッセージ" if viewer_user_id == shop_id else "購入者からメッセージ",
        body=preview,
        payload={"shop_id": shop_id, "buyer_user_id": thread.buyer_user_id},
    )

    return ShopDmMessage(

        id=message.id,

        sender_user_id=message.sender_user_id,

        body=message.body,

        image_url=message.image_url,

        file_url=message.file_url,

        file_name=message.file_name,

        created_at=message.created_at,

        is_mine=True,

    )

