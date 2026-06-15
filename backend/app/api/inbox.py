"""受信トレイ API"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps_wp import get_wp_user_id_required
from app.core.database import get_db
from app.schemas.user_message import InboxResponse
from app.services import inbox_service

router = APIRouter(prefix="/inbox", tags=["inbox"])


@router.get("", response_model=InboxResponse)
def get_inbox(
    db: Session = Depends(get_db),
    viewer_user_id: int = Depends(get_wp_user_id_required),
) -> InboxResponse:
    return inbox_service.list_inbox(db, viewer_user_id)
