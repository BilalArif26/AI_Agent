"""Supabase JWT verification and authenticated user context."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

import httpx
import jwt
from fastapi import HTTPException, status

from app.core.config import Settings


@dataclass(frozen=True)
class AuthUser:
    id: str
    email: Optional[str]
    full_name: str
    avatar_url: Optional[str]
    tier: str
    access_token: str

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "email": self.email,
            "full_name": self.full_name,
            "avatar_url": self.avatar_url,
            "tier": self.tier,
        }


def _derive_display_name(email: Optional[str], metadata: Optional[dict]) -> str:
    meta = metadata or {}
    for key in ("full_name", "name", "display_name"):
        val = meta.get(key)
        if isinstance(val, str) and val.strip():
            return val.strip()
    if email and "@" in email:
        return email.split("@", 1)[0].replace(".", " ").replace("_", " ").title()
    return "User"


def _verify_jwt_locally(token: str, settings: Settings) -> Optional[dict]:
    if settings.is_placeholder(settings.supabase_jwt_secret):
        return None
    try:
        payload = jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            audience="authenticated",
            options={"verify_aud": True},
        )
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Your session has expired. Please sign in again.",
        )
    except jwt.InvalidTokenError:
        # Fallback to remote verification in case project uses ES256/RS256 JWKS
        return None


async def verify_supabase_token(token: str, settings: Settings) -> AuthUser:
    """Verify a Supabase Auth Bearer JWT strictly on the backend."""
    if not token or not token.strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in.",
        )

    if not settings.has_supabase:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase is not configured on the backend yet. Set SUPABASE_URL and SUPABASE_ANON_KEY in backend/.env.",
        )

    clean_token = token.strip()
    local_claims = _verify_jwt_locally(clean_token, settings)

    user_id: Optional[str] = None
    email: Optional[str] = None
    metadata: dict = {}

    if local_claims and local_claims.get("sub"):
        user_id = str(local_claims["sub"])
        email = local_claims.get("email")
        metadata = local_claims.get("user_metadata") or {}
    else:
        # Authoritative verification against Supabase Auth API
        auth_url = f"{settings.supabase_url.rstrip('/')}/auth/v1/user"
        headers = {
            "Authorization": f"Bearer {clean_token}",
            "apikey": settings.supabase_anon_key,
        }
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(auth_url, headers=headers)
        except httpx.HTTPError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Unable to reach Supabase Auth service: {exc}",
            ) from exc

        if resp.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired authentication token. Please sign in again.",
            )

        data = resp.json()
        user_id = data.get("id")
        email = data.get("email")
        metadata = data.get("user_metadata") or {}

    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication payload.",
        )

    # Fetch profile metadata & tier from Supabase (never trust client claims for tier!)
    full_name = _derive_display_name(email, metadata)
    avatar_url = metadata.get("avatar_url")
    tier = "free"

    profile = await _fetch_profile_safe(user_id, clean_token, settings)
    if profile:
        if profile.get("full_name"):
            full_name = profile["full_name"]
        if profile.get("avatar_url"):
            avatar_url = profile["avatar_url"]
        if profile.get("tier") in ("free", "pro"):
            tier = profile["tier"]

    return AuthUser(
        id=user_id,
        email=email,
        full_name=full_name,
        avatar_url=avatar_url,
        tier=tier,
        access_token=clean_token,
    )


async def _fetch_profile_safe(
    user_id: str,
    access_token: str,
    settings: Settings,
) -> Optional[dict]:
    if not settings.has_supabase:
        return None

    api_key = (
        settings.supabase_service_role_key
        if settings.has_supabase_service_role
        else settings.supabase_anon_key
    )
    bearer = (
        settings.supabase_service_role_key
        if settings.has_supabase_service_role
        else access_token
    )
    url = (
        f"{settings.supabase_url.rstrip('/')}/rest/v1/profiles"
        f"?id=eq.{user_id}&select=id,full_name,avatar_url,tier"
    )
    headers = {
        "apikey": api_key,
        "Authorization": f"Bearer {bearer}",
    }
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(url, headers=headers)
        if resp.status_code == 200:
            rows = resp.json()
            if isinstance(rows, list) and rows:
                return rows[0]
    except httpx.HTTPError:
        return None
    return None
