from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.api.deps import get_current_user
from app.core.config import Settings, get_settings
from app.core.security import AuthUser
from app.db.supabase_client import SupabaseRestClient, SupabaseRestError
from app.services.usage_service import UsageService

router = APIRouter(prefix="/auth", tags=["Authentication"])


class UpdateProfilePayload(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=100)
    avatar_url: Optional[str] = Field(default=None, max_length=500)


@router.get("/me")
async def get_me(
    user: AuthUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    usage_service = UsageService(settings)
    try:
        usage = await usage_service.get_status(user)
    except HTTPException:
        usage = None
    return {
        "user": user.to_dict(),
        "usage": usage,
    }


@router.put("/profile")
async def update_profile(
    payload: UpdateProfilePayload,
    user: AuthUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    db = SupabaseRestClient(settings)
    update_fields = {"full_name": payload.full_name.strip()}
    if payload.avatar_url is not None:
        update_fields["avatar_url"] = payload.avatar_url.strip() or None
    try:
        rows = await db.update(
            "profiles",
            update_fields,
            params={"id": f"eq.{user.id}"},
            access_token=user.access_token,
        )
    except SupabaseRestError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to update profile: {exc.message}",
        ) from exc

    profile = rows[0] if rows else {**user.to_dict(), **update_fields}
    return {"profile": profile}
