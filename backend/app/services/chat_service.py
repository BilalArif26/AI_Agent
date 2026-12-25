"""Conversation & message persistence service backed by Supabase PostgreSQL (RLS enforced)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Dict, List, Optional

from fastapi import HTTPException, status

from app.core.config import Settings
from app.core.security import AuthUser
from app.db.supabase_client import SupabaseRestClient, SupabaseRestError


def make_conversation_title(prompt: str) -> str:
    clean = " ".join((prompt or "").strip().split())
    if not clean:
        return "New chat"
    if len(clean) <= 52:
        return clean
    return clean[:49].rstrip() + "..."


class ChatService:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.db = SupabaseRestClient(settings)

    async def list_conversations(self, user: AuthUser) -> List[Dict]:
        try:
            return await self.db.select(
                "conversations",
                params={
                    "user_id": f"eq.{user.id}",
                    "select": "id,title,provider,model_id,created_at,updated_at",
                    "order": "updated_at.desc",
                    "limit": "100",
                },
                access_token=user.access_token,
            )
        except SupabaseRestError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Failed to load conversations: {exc.message}",
            ) from exc

    async def get_conversation(self, user: AuthUser, conversation_id: str) -> Dict:
        try:
            rows = await self.db.select(
                "conversations",
                params={
                    "id": f"eq.{conversation_id}",
                    "user_id": f"eq.{user.id}",
                    "select": "id,title,provider,model_id,created_at,updated_at",
                },
                access_token=user.access_token,
            )
        except SupabaseRestError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Failed to fetch conversation: {exc.message}",
            ) from exc
        if not rows:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found.",
            )
        return rows[0]

    async def create_conversation(
        self,
        user: AuthUser,
        *,
        title: str,
        provider: str,
        model_id: str,
    ) -> Dict:
        try:
            rows = await self.db.insert(
                "conversations",
                {
                    "user_id": user.id,
                    "title": title or "New chat",
                    "provider": provider,
                    "model_id": model_id,
                },
                access_token=user.access_token,
            )
        except SupabaseRestError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Failed to create conversation: {exc.message}",
            ) from exc
        return rows[0]

    async def update_conversation(
        self,
        user: AuthUser,
        conversation_id: str,
        *,
        title: Optional[str] = None,
        provider: Optional[str] = None,
        model_id: Optional[str] = None,
    ) -> Dict:
        payload: Dict = {"updated_at": datetime.now(timezone.utc).isoformat()}
        if title is not None:
            payload["title"] = title.strip()[:120] or "New chat"
        if provider is not None:
            payload["provider"] = provider
        if model_id is not None:
            payload["model_id"] = model_id
        try:
            rows = await self.db.update(
                "conversations",
                payload,
                params={"id": f"eq.{conversation_id}", "user_id": f"eq.{user.id}"},
                access_token=user.access_token,
            )
        except SupabaseRestError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Failed to update conversation: {exc.message}",
            ) from exc
        if not rows:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        return rows[0]

    async def delete_conversation(self, user: AuthUser, conversation_id: str) -> None:
        # Verify ownership first
        await self.get_conversation(user, conversation_id)
        try:
            await self.db.delete(
                "conversations",
                params={"id": f"eq.{conversation_id}", "user_id": f"eq.{user.id}"},
                access_token=user.access_token,
            )
        except SupabaseRestError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Failed to delete conversation: {exc.message}",
            ) from exc

    async def list_messages(self, user: AuthUser, conversation_id: str) -> List[Dict]:
        try:
            return await self.db.select(
                "messages",
                params={
                    "conversation_id": f"eq.{conversation_id}",
                    "user_id": f"eq.{user.id}",
                    "select": "id,conversation_id,role,content,provider,model_id,attachments,metadata,created_at",
                    "order": "created_at.asc",
                },
                access_token=user.access_token,
            )
        except SupabaseRestError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Failed to load messages: {exc.message}",
            ) from exc

    async def add_message(
        self,
        user: AuthUser,
        *,
        conversation_id: str,
        role: str,
        content: str,
        provider: Optional[str] = None,
        model_id: Optional[str] = None,
        attachments: Optional[List[Dict]] = None,
        metadata: Optional[Dict] = None,
    ) -> Dict:
        try:
            rows = await self.db.insert(
                "messages",
                {
                    "conversation_id": conversation_id,
                    "user_id": user.id,
                    "role": role,
                    "content": content,
                    "provider": provider,
                    "model_id": model_id,
                    "attachments": attachments or [],
                    "metadata": metadata or {},
                },
                access_token=user.access_token,
            )
        except SupabaseRestError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Failed to save message: {exc.message}",
            ) from exc
        return rows[0]

    async def log_generated_file(
        self,
        user: AuthUser,
        *,
        file_type: str,
        filename: str,
        mime_type: str,
        size_bytes: int,
        prompt: Optional[str] = None,
        conversation_id: Optional[str] = None,
    ) -> None:
        try:
            await self.db.insert(
                "generated_files",
                {
                    "user_id": user.id,
                    "conversation_id": conversation_id,
                    "file_type": file_type,
                    "filename": filename,
                    "mime_type": mime_type,
                    "size_bytes": size_bytes,
                    "prompt": prompt,
                },
                access_token=user.access_token,
            )
        except SupabaseRestError:
            # Non-blocking metadata record
            pass
