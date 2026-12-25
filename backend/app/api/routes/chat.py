from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from app.api.deps import get_current_user
from app.core.config import Settings, get_settings
from app.core.models_catalog import DEFAULT_MODEL_ID, can_user_access_model, get_model_spec
from app.core.security import AuthUser
from app.services.ai_service import AIService, ProcessedAttachment
from app.services.chat_service import ChatService, make_conversation_title
from app.services.file_processor import process_upload_file
from app.services.usage_service import UsageService

router = APIRouter(prefix="/chat", tags=["Chat Completion"])


@router.post("")
async def send_chat_message(
    message: str = Form(default=""),
    model_id: str = Form(default=DEFAULT_MODEL_ID),
    conversation_id: Optional[str] = Form(default=None),
    files: List[UploadFile] = File(default=[]),
    user: AuthUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    """Send a message (with optional image/document attachments) to Gemini or Groq.

    Enforces:
    - Supabase JWT authentication
    - Model access tier permissions (Free vs Pro)
    - Rolling 3-hour usage limit (20 requests per user)
    """
    prompt = (message or "").strip()
    if not prompt and not files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a message or attach at least one file.",
        )

    # 1. Validate model ID and enforce server-side tier permissions
    spec = get_model_spec(model_id)
    if not spec:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown or unsupported model ID: '{model_id}'.",
        )
    if not can_user_access_model(spec, user.tier):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"{spec.name} is a paid Pro model. Upgrade your plan or switch to a free model.",
        )

    # 2. Enforce rolling 3-hour usage limit before calling AI provider
    usage_service = UsageService(settings)
    await usage_service.enforce_limit(user)

    # 3. Process any uploaded files (Images, PDF, DOC, DOCX, TXT)
    if len(files) > 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You can attach up to 5 files per message.",
        )
    attachments: List[ProcessedAttachment] = []
    for upload in files:
        if upload.filename:
            attachments.append(await process_upload_file(upload, settings.max_upload_bytes))

    # 4. Load or create conversation in Supabase
    chat_service = ChatService(settings)
    is_new_chat = False
    if conversation_id:
        conversation = await chat_service.get_conversation(user, conversation_id)
        history = await chat_service.list_messages(user, conversation_id)
    else:
        is_new_chat = True
        title_source = prompt or (f"Analysis: {attachments[0].filename}" if attachments else "New chat")
        conversation = await chat_service.create_conversation(
            user,
            title=make_conversation_title(title_source),
            provider=spec.provider,
            model_id=spec.id,
        )
        history = []

    # 5. Call unified AI service (Gemini or Groq)
    ai_service = AIService(settings)
    ai_result = await ai_service.generate_chat(
        spec=spec,
        history=history,
        user_prompt=prompt,
        attachments=attachments,
    )

    # 6. Persist user and assistant messages in Supabase
    att_metadata = [a.to_metadata() for a in attachments]
    user_display_content = prompt or f"Uploaded {len(attachments)} file(s) for analysis."
    saved_user_msg = await chat_service.add_message(
        user,
        conversation_id=conversation["id"],
        role="user",
        content=user_display_content,
        provider=spec.provider,
        model_id=spec.id,
        attachments=att_metadata,
    )
    saved_assistant_msg = await chat_service.add_message(
        user,
        conversation_id=conversation["id"],
        role="assistant",
        content=ai_result.content,
        provider=ai_result.provider,
        model_id=ai_result.model_id,
        metadata={"tokens_estimated": ai_result.tokens_estimated},
    )

    if not is_new_chat:
        conversation = await chat_service.update_conversation(
            user,
            conversation["id"],
            provider=spec.provider,
            model_id=spec.id,
        )

    # 7. Record usage in Supabase and return fresh quota snapshot
    updated_usage = await usage_service.record_usage(
        user,
        request_type="chat",
        provider=ai_result.provider,
        model_id=ai_result.model_id,
        tokens_estimated=ai_result.tokens_estimated,
    )

    return {
        "conversation": conversation,
        "user_message": saved_user_msg,
        "assistant_message": saved_assistant_msg,
        "usage": updated_usage,
    }
