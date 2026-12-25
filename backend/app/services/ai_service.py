"""Unified AI service routing requests to Google Gemini (google-genai) or Groq (groq)."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass
from typing import Dict, List, Optional

from fastapi import HTTPException, status
from google import genai
from google.genai import types as genai_types
from groq import Groq

from app.core.config import Settings
from app.core.models_catalog import MODEL_CATALOG, ModelSpec

SYSTEM_INSTRUCTION = (
    "You are NovaChat AI, a helpful, articulate, and accurate AI assistant. "
    "Use clear Markdown formatting (headings, bullet points, tables, and fenced code blocks with language tags) "
    "when it improves readability. Be concise yet thorough. If the user uploads documents or images, analyze "
    "their exact content faithfully and cite details from the attached files."
)


@dataclass
class ProcessedAttachment:
    filename: str
    mime_type: str
    kind: str  # "image" | "document"
    extracted_text: str = ""
    raw_bytes: Optional[bytes] = None
    size_bytes: int = 0
    page_count: Optional[int] = None
    width: Optional[int] = None
    height: Optional[int] = None

    def to_metadata(self) -> dict:
        return {
            "filename": self.filename,
            "mime_type": self.mime_type,
            "kind": self.kind,
            "size_bytes": self.size_bytes,
            "page_count": self.page_count,
            "width": self.width,
            "height": self.height,
        }


@dataclass
class AIResponse:
    content: str
    provider: str
    model_id: str
    tokens_estimated: int


class AIService:
    """Routes chat completions to Google Gemini or Groq using official Python SDKs."""

    def __init__(self, settings: Settings):
        self.settings = settings

    def _get_gemini_client(self) -> genai.Client:
        if not self.settings.has_gemini_key:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="GEMINI_API_KEY is not configured in backend/.env.",
            )
        return genai.Client(api_key=self.settings.gemini_api_key)

    def _get_groq_client(self) -> Groq:
        if not self.settings.has_groq_key:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="GROQ_API_KEY is not configured in backend/.env.",
            )
        return Groq(api_key=self.settings.groq_api_key)

    def _build_document_context(self, attachments: List[ProcessedAttachment]) -> str:
        sections: List[str] = []
        for att in attachments:
            if att.kind == "document" and att.extracted_text.strip():
                text = att.extracted_text.strip()
                # Keep prompt size reasonable while preserving rich context
                if len(text) > 40000:
                    text = text[:40000] + "\n\n[...document content truncated for context limit...]"
                sections.append(
                    f"--- Attached Document: {att.filename} ---\n{text}\n--- End of {att.filename} ---"
                )
        return "\n\n".join(sections)

    async def generate_chat(
        self,
        *,
        spec: ModelSpec,
        history: List[Dict[str, str]],
        user_prompt: str,
        attachments: Optional[List[ProcessedAttachment]] = None,
        system_prompt: Optional[str] = None,
    ) -> AIResponse:
        att_list = attachments or []
        effective_system = system_prompt or SYSTEM_INSTRUCTION

        if spec.provider == "gemini":
            return await asyncio.to_thread(
                self._call_gemini_sync,
                spec,
                history,
                user_prompt,
                att_list,
                effective_system,
            )
        if spec.provider == "groq":
            return await asyncio.to_thread(
                self._call_groq_sync,
                spec,
                history,
                user_prompt,
                att_list,
                effective_system,
            )

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported AI provider: {spec.provider}",
        )

    def _call_gemini_sync(
        self,
        spec: ModelSpec,
        history: List[Dict[str, str]],
        user_prompt: str,
        attachments: List[ProcessedAttachment],
        system_prompt: str,
    ) -> AIResponse:
        client = self._get_gemini_client()

        contents: List[genai_types.Content] = []
        # Include recent chat history
        for msg in history[-20:]:
            role = "model" if msg.get("role") == "assistant" else "user"
            text = (msg.get("content") or "").strip()
            if text:
                contents.append(
                    genai_types.Content(
                        role=role,
                        parts=[genai_types.Part.from_text(text=text)],
                    )
                )

        # Build current user turn parts (documents + images + user prompt)
        parts: List[genai_types.Part] = []
        doc_context = self._build_document_context(attachments)
        if doc_context:
            parts.append(genai_types.Part.from_text(text=doc_context))

        for att in attachments:
            if att.kind == "image" and att.raw_bytes:
                parts.append(
                    genai_types.Part.from_bytes(
                        data=att.raw_bytes,
                        mime_type=att.mime_type or "image/jpeg",
                    )
                )

        prompt_text = user_prompt.strip() or (
            "Please analyze the attached file(s) and provide a clear, helpful summary."
        )
        parts.append(genai_types.Part.from_text(text=prompt_text))
        contents.append(genai_types.Content(role="user", parts=parts))

        try:
            response = client.models.generate_content(
                model=spec.id,
                contents=contents,
                config=genai_types.GenerateContentConfig(
                    system_instruction=system_prompt,
                    temperature=0.7,
                ),
            )
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Gemini API error ({spec.id}): {exc}",
            ) from exc

        output_text = (getattr(response, "text", None) or "").strip()
        if not output_text:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Gemini returned an empty response. Try rephrasing your prompt or selecting another model.",
            )

        tokens = max(1, (len(prompt_text) + len(output_text)) // 4)
        usage_meta = getattr(response, "usage_metadata", None)
        if usage_meta and getattr(usage_meta, "total_token_count", None):
            tokens = int(usage_meta.total_token_count)

        return AIResponse(
            content=output_text,
            provider="gemini",
            model_id=spec.id,
            tokens_estimated=tokens,
        )

    def _call_groq_sync(
        self,
        spec: ModelSpec,
        history: List[Dict[str, str]],
        user_prompt: str,
        attachments: List[ProcessedAttachment],
        system_prompt: str,
    ) -> AIResponse:
        client = self._get_groq_client()

        image_attachments = [a for a in attachments if a.kind == "image"]
        if image_attachments and not spec.supports_vision:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"{spec.name} does not support image analysis. "
                    "Please switch to a Gemini model (e.g. Gemini 3.8 Flash) for uploaded images."
                ),
            )

        messages: List[dict] = [{"role": "system", "content": system_prompt}]
        for msg in history[-20:]:
            role = msg.get("role")
            content = (msg.get("content") or "").strip()
            if role in ("user", "assistant") and content:
                messages.append({"role": role, "content": content})

        doc_context = self._build_document_context(attachments)
        prompt_text = user_prompt.strip() or (
            "Please analyze the attached document(s) and provide a clear summary."
        )
        full_user_text = f"{doc_context}\n\n{prompt_text}" if doc_context else prompt_text

        if image_attachments and spec.supports_vision:
            import base64

            content_blocks: List[dict] = [{"type": "text", "text": full_user_text}]
            for img in image_attachments:
                if img.raw_bytes:
                    b64 = base64.b64encode(img.raw_bytes).decode("ascii")
                    content_blocks.append(
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:{img.mime_type};base64,{b64}"},
                        }
                    )
            messages.append({"role": "user", "content": content_blocks})
        else:
            messages.append({"role": "user", "content": full_user_text})

        try:
            completion = client.chat.completions.create(
                model=spec.id,
                messages=messages,
                temperature=0.7,
            )
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Groq API error ({spec.id}): {exc}",
            ) from exc

        choice = completion.choices[0] if completion.choices else None
        output_text = (getattr(choice.message, "content", None) or "").strip() if choice else ""
        if not output_text:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Groq returned an empty response. Try another prompt or model.",
            )

        tokens = max(1, (len(full_user_text) + len(output_text)) // 4)
        usage = getattr(completion, "usage", None)
        if usage and getattr(usage, "total_tokens", None):
            tokens = int(usage.total_tokens)

        return AIResponse(
            content=output_text,
            provider="groq",
            model_id=spec.id,
            tokens_estimated=tokens,
        )

    async def verify_live_models(self) -> Dict:
        """Query live model lists from Gemini and Groq to verify catalog IDs."""
        return await asyncio.to_thread(self._verify_live_models_sync)

    def _verify_live_models_sync(self) -> Dict:
        result: Dict = {
            "gemini": {"configured": self.settings.has_gemini_key, "live_models": [], "error": None},
            "groq": {"configured": self.settings.has_groq_key, "live_models": [], "error": None},
            "catalog_status": {},
        }

        gemini_ids = set()
        if self.settings.has_gemini_key:
            try:
                client = self._get_gemini_client()
                for m in client.models.list():
                    raw_name = getattr(m, "name", "") or ""
                    clean_id = raw_name.replace("models/", "")
                    if clean_id:
                        gemini_ids.add(clean_id)
                result["gemini"]["live_models"] = sorted(gemini_ids)
            except Exception as exc:
                result["gemini"]["error"] = str(exc)

        groq_ids = set()
        if self.settings.has_groq_key:
            try:
                client = self._get_groq_client()
                models_resp = client.models.list()
                for m in getattr(models_resp, "data", []) or []:
                    mid = getattr(m, "id", "")
                    if mid:
                        groq_ids.add(mid)
                result["groq"]["live_models"] = sorted(groq_ids)
            except Exception as exc:
                result["groq"]["error"] = str(exc)

        for spec in MODEL_CATALOG:
            if spec.provider == "gemini":
                if not self.settings.has_gemini_key or result["gemini"]["error"]:
                    status_label = "unverified"
                else:
                    status_label = "available" if spec.id in gemini_ids else "not_found_for_key"
            else:
                if not self.settings.has_groq_key or result["groq"]["error"]:
                    status_label = "unverified"
                else:
                    status_label = "available" if spec.id in groq_ids else "not_found_for_key"
            result["catalog_status"][spec.id] = status_label

        return result
