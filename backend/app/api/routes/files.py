from __future__ import annotations

from fastapi import APIRouter, Depends, File, UploadFile

from app.api.deps import get_current_user
from app.core.config import Settings, get_settings
from app.core.security import AuthUser
from app.services.file_processor import process_upload_file

router = APIRouter(prefix="/files", tags=["Files"])


@router.post("/parse")
async def parse_uploaded_file(
    file: UploadFile = File(...),
    user: AuthUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    """Validate and parse an uploaded image/PDF/DOC/DOCX/TXT file for authenticated users."""
    attachment = await process_upload_file(file, settings.max_upload_bytes)
    preview_text = attachment.extracted_text[:600] if attachment.extracted_text else ""
    return {
        "file": {
            **attachment.to_metadata(),
            "text_preview": preview_text,
            "extracted_length": len(attachment.extracted_text or ""),
        }
    }
