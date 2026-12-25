from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from pydantic import BaseModel, Field

from app.api.deps import get_current_user
from app.core.config import Settings, get_settings
from app.core.models_catalog import DEFAULT_MODEL_ID, can_user_access_model, get_model_spec
from app.core.security import AuthUser
from app.services.ai_service import AIService
from app.services.chat_service import ChatService
from app.services.file_generator import (
    generate_docx_bytes,
    generate_image_bytes,
    generate_pdf_bytes,
)
from app.services.usage_service import UsageService

router = APIRouter(prefix="/generate", tags=["File Generation"])


class DocumentGeneratePayload(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    subtitle: Optional[str] = Field(default=None, max_length=240)
    content: str = Field(default="", max_length=100000)
    prompt: Optional[str] = Field(default=None, max_length=4000)
    draft_with_ai: bool = Field(default=False)
    model_id: str = Field(default=DEFAULT_MODEL_ID)
    conversation_id: Optional[str] = Field(default=None)


class ImageGeneratePayload(BaseModel):
    prompt: str = Field(..., min_length=3, max_length=2000)
    aspect_ratio: str = Field(default="1:1")
    conversation_id: Optional[str] = Field(default=None)


async def _resolve_document_content(
    payload: DocumentGeneratePayload,
    file_label: str,
    user: AuthUser,
    settings: Settings,
) -> tuple[str, Optional[str], Optional[str], int]:
    """Return (final_content, provider, model_id, tokens_estimated)."""
    if payload.draft_with_ai:
        spec = get_model_spec(payload.model_id)
        if not spec:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unknown model ID: {payload.model_id}",
            )
        if not can_user_access_model(spec, user.tier):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"{spec.name} requires a Pro plan.",
            )
        user_topic = (payload.prompt or payload.content or payload.title).strip()
        ai = AIService(settings)
        res = await ai.generate_chat(
            spec=spec,
            history=[],
            user_prompt=(
                f"Write a polished, well-structured {file_label} document titled '{payload.title}'.\n"
                f"Requirements / topic:\n{user_topic}\n\n"
                "Format using clean Markdown headings (##, ###), concise paragraphs, bullet lists, "
                "and Markdown tables where appropriate. Do not wrap the whole document in code fences."
            ),
            system_prompt=(
                "You are an expert technical writer producing executive-ready documents. "
                "Output only the clean document body in Markdown."
            ),
        )
        return res.content, res.provider, res.model_id, res.tokens_estimated

    content = (payload.content or "").strip()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide document content or enable 'Draft with AI'.",
        )
    return content, None, None, 0


@router.post("/pdf")
async def create_pdf(
    payload: DocumentGeneratePayload,
    user: AuthUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    usage_service = UsageService(settings)
    if payload.draft_with_ai:
        await usage_service.enforce_limit(user)

    final_content, provider, model_id, tokens = await _resolve_document_content(
        payload, "PDF", user, settings
    )
    pdf_bytes, filename = generate_pdf_bytes(
        title=payload.title,
        content=final_content,
        subtitle=payload.subtitle,
        author=user.full_name or "NovaChat AI",
    )

    chat_service = ChatService(settings)
    await chat_service.log_generated_file(
        user,
        file_type="pdf",
        filename=filename,
        mime_type="application/pdf",
        size_bytes=len(pdf_bytes),
        prompt=payload.prompt or payload.title,
        conversation_id=payload.conversation_id,
    )
    if payload.draft_with_ai:
        await usage_service.record_usage(
            user,
            request_type="pdf_gen",
            provider=provider,
            model_id=model_id,
            tokens_estimated=tokens,
        )

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Generated-Filename": filename,
        },
    )


@router.post("/docx")
async def create_docx(
    payload: DocumentGeneratePayload,
    user: AuthUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    usage_service = UsageService(settings)
    if payload.draft_with_ai:
        await usage_service.enforce_limit(user)

    final_content, provider, model_id, tokens = await _resolve_document_content(
        payload, "Word (DOCX)", user, settings
    )
    docx_bytes, filename = generate_docx_bytes(
        title=payload.title,
        content=final_content,
        subtitle=payload.subtitle,
        author=user.full_name or "NovaChat AI",
    )

    mime_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    chat_service = ChatService(settings)
    await chat_service.log_generated_file(
        user,
        file_type="docx",
        filename=filename,
        mime_type=mime_type,
        size_bytes=len(docx_bytes),
        prompt=payload.prompt or payload.title,
        conversation_id=payload.conversation_id,
    )
    if payload.draft_with_ai:
        await usage_service.record_usage(
            user,
            request_type="docx_gen",
            provider=provider,
            model_id=model_id,
            tokens_estimated=tokens,
        )

    return Response(
        content=docx_bytes,
        media_type=mime_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Generated-Filename": filename,
        },
    )


@router.post("/image")
async def create_image(
    payload: ImageGeneratePayload,
    user: AuthUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    usage_service = UsageService(settings)
    await usage_service.enforce_limit(user)

    img_bytes, mime_type, filename = await generate_image_bytes(
        prompt=payload.prompt,
        settings=settings,
        aspect_ratio=payload.aspect_ratio,
    )

    chat_service = ChatService(settings)
    await chat_service.log_generated_file(
        user,
        file_type="image",
        filename=filename,
        mime_type=mime_type,
        size_bytes=len(img_bytes),
        prompt=payload.prompt,
        conversation_id=payload.conversation_id,
    )
    await usage_service.record_usage(
        user,
        request_type="image_gen",
        provider="gemini",
        model_id=settings.gemini_image_model,
        tokens_estimated=0,
    )

    return Response(
        content=img_bytes,
        media_type=mime_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Generated-Filename": filename,
        },
    )
