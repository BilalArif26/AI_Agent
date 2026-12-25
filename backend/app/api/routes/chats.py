from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, Field

from app.api.deps import get_current_user
from app.core.config import Settings, get_settings
from app.core.models_catalog import DEFAULT_MODEL_ID, get_model_spec
from app.core.security import AuthUser
from app.services.chat_service import ChatService

router = APIRouter(prefix="/chats", tags=["Chats"])


class CreateChatPayload(BaseModel):
    title: str = Field(default="New chat", max_length=120)
    model_id: str = Field(default=DEFAULT_MODEL_ID)


class UpdateChatPayload(BaseModel):
    title: str = Field(..., min_length=1, max_length=120)


@router.get("")
async def list_chats(
    user: AuthUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    service = ChatService(settings)
    chats = await service.list_conversations(user)
    return {"chats": chats}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_chat(
    payload: CreateChatPayload,
    user: AuthUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    spec = get_model_spec(payload.model_id) or get_model_spec(DEFAULT_MODEL_ID)
    service = ChatService(settings)
    chat = await service.create_conversation(
        user,
        title=payload.title.strip() or "New chat",
        provider=spec.provider,
        model_id=spec.id,
    )
    return {"chat": chat}


@router.get("/{conversation_id}")
async def get_chat_with_messages(
    conversation_id: str,
    user: AuthUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    service = ChatService(settings)
    chat = await service.get_conversation(user, conversation_id)
    messages = await service.list_messages(user, conversation_id)
    return {"chat": chat, "messages": messages}


@router.patch("/{conversation_id}")
async def rename_chat(
    conversation_id: str,
    payload: UpdateChatPayload,
    user: AuthUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    service = ChatService(settings)
    updated = await service.update_conversation(
        user,
        conversation_id,
        title=payload.title,
    )
    return {"chat": updated}


@router.delete("/{conversation_id}", status_code=status.HTTP_200_OK)
async def delete_chat(
    conversation_id: str,
    user: AuthUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    service = ChatService(settings)
    await service.delete_conversation(user, conversation_id)
    return {"deleted": True, "id": conversation_id}
