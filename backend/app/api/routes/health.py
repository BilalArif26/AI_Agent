from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings

router = APIRouter(tags=["Health"])


@router.get("/health")
async def health_check(settings: Settings = Depends(get_settings)):
    return {
        "status": "ok",
        "app": settings.app_name,
        "environment": settings.environment,
        "providers": {
            "gemini_configured": settings.has_gemini_key,
            "groq_configured": settings.has_groq_key,
            "supabase_configured": settings.has_supabase,
            "supabase_service_role_configured": settings.has_supabase_service_role,
        },
        "usage_policy": {
            "limit": settings.usage_limit_requests,
            "window_hours": settings.usage_window_hours,
        },
        "missing_secrets": settings.missing_secrets(),
    }
