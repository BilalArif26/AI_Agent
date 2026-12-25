from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.core.config import Settings, get_settings
from app.core.security import AuthUser
from app.services.usage_service import UsageService

router = APIRouter(prefix="/usage", tags=["Usage Limits"])


@router.get("")
async def get_usage_status(
    user: AuthUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    service = UsageService(settings)
    usage = await service.get_status(user)
    return {"usage": usage}
