from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user, get_optional_user
from app.core.config import Settings, get_settings
from app.core.models_catalog import DEFAULT_MODEL_ID, list_models_for_user
from app.core.security import AuthUser
from app.services.ai_service import AIService

router = APIRouter(prefix="/models", tags=["Models"])


@router.get("")
async def get_models(
    user: Optional[AuthUser] = Depends(get_optional_user),
    settings: Settings = Depends(get_settings),
):
    tier = user.tier if user else "free"
    return {
        "default_model_id": DEFAULT_MODEL_ID,
        "user_tier": tier,
        "models": list_models_for_user(
            user_tier=tier,
            gemini_configured=settings.has_gemini_key,
            groq_configured=settings.has_groq_key,
        ),
        "image_generation": {
            "model": settings.gemini_image_model,
            "configured": settings.has_gemini_key,
        },
    }


@router.get("/verify")
async def verify_models_live(
    user: AuthUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    """Query Google Gemini and Groq APIs to verify live availability of configured models."""
    ai = AIService(settings)
    return await ai.verify_live_models()
