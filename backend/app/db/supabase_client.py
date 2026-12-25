"""Async Supabase PostgREST client helper respecting Row Level Security (RLS)."""

from __future__ import annotations

from typing import Any, Dict, Optional

import httpx
from fastapi import HTTPException, status

from app.core.config import Settings


class SupabaseRestError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


class SupabaseRestClient:
    """Thin async wrapper around Supabase PostgREST API.

    - Uses the user's JWT for user-scoped operations so PostgreSQL RLS policies
      are strictly enforced on every query.
    - Uses `service_role` strictly for server-side authoritative operations
      (e.g. rolling usage quota tracking and tier reads).
    """

    def __init__(self, settings: Settings):
        self.settings = settings
        self.base_url = settings.supabase_url.rstrip("/")

    def _ensure_configured(self) -> None:
        if not self.settings.has_supabase:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Supabase is not configured. Add SUPABASE_URL and SUPABASE_ANON_KEY to backend/.env.",
            )

    def _headers(
        self,
        access_token: Optional[str] = None,
        use_service_role: bool = False,
        prefer: Optional[str] = None,
    ) -> Dict[str, str]:
        self._ensure_configured()
        if use_service_role and self.settings.has_supabase_service_role:
            key = self.settings.supabase_service_role_key
            bearer = key
        elif access_token:
            key = self.settings.supabase_anon_key
            bearer = access_token
        else:
            key = self.settings.supabase_anon_key
            bearer = key

        headers = {
            "apikey": key,
            "Authorization": f"Bearer {bearer}",
            "Content-Type": "application/json",
        }
        if prefer:
            headers["Prefer"] = prefer
        return headers

    async def request(
        self,
        method: str,
        path: str,
        *,
        params: Optional[Dict[str, Any]] = None,
        json_body: Any = None,
        access_token: Optional[str] = None,
        use_service_role: bool = False,
        prefer: Optional[str] = None,
    ) -> Any:
        url = f"{self.base_url}/rest/v1/{path.lstrip('/')}"
        headers = self._headers(
            access_token=access_token,
            use_service_role=use_service_role,
            prefer=prefer,
        )
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.request(
                    method=method.upper(),
                    url=url,
                    params=params,
                    json=json_body,
                    headers=headers,
                )
        except httpx.HTTPError as exc:
            raise SupabaseRestError(502, f"Supabase network error: {exc}") from exc

        if resp.status_code >= 400:
            try:
                err_data = resp.json()
                message = err_data.get("message") or err_data.get("details") or resp.text
            except Exception:
                message = resp.text
            raise SupabaseRestError(resp.status_code, str(message))

        if not resp.text:
            return None
        try:
            return resp.json()
        except Exception:
            return resp.text

    async def select(
        self,
        table: str,
        *,
        params: Optional[Dict[str, Any]] = None,
        access_token: Optional[str] = None,
        use_service_role: bool = False,
    ) -> list:
        result = await self.request(
            "GET",
            table,
            params=params,
            access_token=access_token,
            use_service_role=use_service_role,
        )
        return result if isinstance(result, list) else []

    async def insert(
        self,
        table: str,
        payload: dict | list,
        *,
        access_token: Optional[str] = None,
        use_service_role: bool = False,
    ) -> list:
        result = await self.request(
            "POST",
            table,
            json_body=payload,
            access_token=access_token,
            use_service_role=use_service_role,
            prefer="return=representation",
        )
        return result if isinstance(result, list) else ([result] if result else [])

    async def update(
        self,
        table: str,
        payload: dict,
        *,
        params: Dict[str, Any],
        access_token: Optional[str] = None,
        use_service_role: bool = False,
    ) -> list:
        result = await self.request(
            "PATCH",
            table,
            params=params,
            json_body=payload,
            access_token=access_token,
            use_service_role=use_service_role,
            prefer="return=representation",
        )
        return result if isinstance(result, list) else ([result] if result else [])

    async def delete(
        self,
        table: str,
        *,
        params: Dict[str, Any],
        access_token: Optional[str] = None,
        use_service_role: bool = False,
    ) -> None:
        await self.request(
            "DELETE",
            table,
            params=params,
            access_token=access_token,
            use_service_role=use_service_role,
            prefer="return=minimal",
        )

    async def rpc(
        self,
        fn_name: str,
        payload: dict,
        *,
        access_token: Optional[str] = None,
        use_service_role: bool = False,
    ) -> Any:
        return await self.request(
            "POST",
            f"rpc/{fn_name}",
            json_body=payload,
            access_token=access_token,
            use_service_role=use_service_role,
        )
