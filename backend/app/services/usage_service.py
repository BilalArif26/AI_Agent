"""Rolling 3-hour usage limit service (20 AI requests per registered user)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Dict, Optional

from fastapi import HTTPException, status

from app.core.config import Settings
from app.core.security import AuthUser
from app.db.supabase_client import SupabaseRestClient, SupabaseRestError


def _parse_iso(ts: str) -> datetime:
    cleaned = ts.replace("Z", "+00:00")
    dt = datetime.fromisoformat(cleaned)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def compute_usage_status(
    timestamps: list[datetime],
    limit: int,
    window_hours: int,
    now: Optional[datetime] = None,
) -> Dict:
    current = now or datetime.now(timezone.utc)
    window_start = current - timedelta(hours=window_hours)
    in_window = sorted(ts for ts in timestamps if ts >= window_start)

    used = len(in_window)
    remaining = max(limit - used, 0)
    reset_at: Optional[datetime] = None
    reset_in_seconds = 0

    if in_window:
        # The earliest request inside the rolling window expires first, freeing a slot.
        reset_at = in_window[0] + timedelta(hours=window_hours)
        reset_in_seconds = max(0, int((reset_at - current).total_seconds()))

    return {
        "limit": limit,
        "used": used,
        "remaining": remaining,
        "window_hours": window_hours,
        "is_exhausted": used >= limit,
        "reset_at": reset_at.isoformat() if reset_at else None,
        "reset_in_seconds": reset_in_seconds,
    }


class UsageService:
    """Enforces and records rolling usage quotas in Supabase `usage_logs`."""

    def __init__(self, settings: Settings):
        self.settings = settings
        self.db = SupabaseRestClient(settings)

    async def get_status(self, user: AuthUser) -> Dict:
        window_hours = self.settings.usage_window_hours
        limit = self.settings.usage_limit_requests
        now = datetime.now(timezone.utc)
        cutoff_iso = (now - timedelta(hours=window_hours)).isoformat()

        use_sr = self.settings.has_supabase_service_role
        try:
            rows = await self.db.select(
                "usage_logs",
                params={
                    "user_id": f"eq.{user.id}",
                    "created_at": f"gte.{cutoff_iso}",
                    "select": "created_at",
                    "order": "created_at.asc",
                },
                access_token=user.access_token,
                use_service_role=use_sr,
            )
        except SupabaseRestError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Failed to read usage logs from Supabase: {exc.message}",
            ) from exc

        timestamps = [_parse_iso(row["created_at"]) for row in rows if row.get("created_at")]
        return compute_usage_status(
            timestamps=timestamps,
            limit=limit,
            window_hours=window_hours,
            now=now,
        )

    async def enforce_limit(self, user: AuthUser) -> Dict:
        usage = await self.get_status(user)
        if usage["is_exhausted"]:
            reset_in = usage["reset_in_seconds"]
            mins = reset_in // 60
            secs = reset_in % 60
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "message": (
                        f"You have reached your limit of {usage['limit']} AI requests per "
                        f"{usage['window_hours']} hours. Next slot unlocks in {mins}m {secs}s."
                    ),
                    "usage": usage,
                },
                headers={"Retry-After": str(max(1, reset_in))},
            )
        return usage

    async def record_usage(
        self,
        user: AuthUser,
        *,
        request_type: str,
        provider: Optional[str] = None,
        model_id: Optional[str] = None,
        tokens_estimated: int = 0,
    ) -> Dict:
        use_sr = self.settings.has_supabase_service_role
        payload = {
            "user_id": user.id,
            "request_type": request_type,
            "provider": provider,
            "model_id": model_id,
            "tokens_estimated": max(0, int(tokens_estimated)),
        }
        try:
            await self.db.insert(
                "usage_logs",
                payload,
                access_token=user.access_token,
                use_service_role=use_sr,
            )
        except SupabaseRestError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Failed to record usage in Supabase: {exc.message}",
            ) from exc

        return await self.get_status(user)
