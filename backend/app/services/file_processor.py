"""Real file parsing & validation for Images, PDF, DOCX, DOC, and TXT uploads."""

from __future__ import annotations

import io
import re
from pathlib import Path
from typing import Tuple

from docx import Document
from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps
from pypdf import PdfReader

from app.services.ai_service import ProcessedAttachment

ALLOWED_EXTENSIONS = {
    ".png",
    ".jpg",
    ".jpeg",
    ".webp",
    ".gif",
    ".bmp",
    ".pdf",
    ".docx",
    ".doc",
    ".txt",
}

IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"}


def sanitize_filename(name: str) -> str:
    base = Path(name or "file").name
    cleaned = re.sub(r"[^A-Za-z0-9._\- ]+", "_", base).strip()
    return cleaned or "upload"


def _extract_pdf_text(data: bytes) -> Tuple[str, int]:
    try:
        reader = PdfReader(io.BytesIO(data))
        pages_text = []
        for idx, page in enumerate(reader.pages, start=1):
            text = (page.extract_text() or "").strip()
            if text:
                pages_text.append(f"[Page {idx}]\n{text}")
        return "\n\n".join(pages_text), len(reader.pages)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not parse PDF file: {exc}",
        ) from exc


def _extract_docx_text(data: bytes) -> str:
    try:
        doc = Document(io.BytesIO(data))
        parts = []
        for para in doc.paragraphs:
            if para.text.strip():
                parts.append(para.text.strip())
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip().replace("\n", " ") for cell in row.cells)
                if row_text.strip(" |"):
                    parts.append(row_text)
        return "\n".join(parts)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not parse DOCX file: {exc}",
        ) from exc


def _extract_doc_text(data: bytes) -> str:
    """Best-effort extraction for legacy binary .doc files.

    Many `.doc` files downloaded from the web are actually RTF or DOCX/HTML;
    classic OLE2 `.doc` files contain readable UTF-16LE / ASCII text streams.
    """
    # Check if disguised DOCX (ZIP magic bytes)
    if data[:4] == b"PK\x03\x04":
        return _extract_docx_text(data)

    # Check if RTF
    if data.lstrip()[:5] == b"{\\rtf":
        text = data.decode("latin-1", errors="ignore")
        text = re.sub(r"\\[a-zA-Z]+-?\d* ?", " ", text)
        text = re.sub(r"[{}]", " ", text)
        text = re.sub(r"\s+", " ", text).strip()
        return text

    # Extract readable ASCII/UTF-16LE text runs from binary .doc
    utf16_matches = re.findall(rb"(?:[\x20-\x7e]\x00){10,}", data)
    utf16_chunks = [m.decode("utf-16le", errors="ignore").strip() for m in utf16_matches]
    if utf16_chunks:
        cleaned = "\n".join(c for c in utf16_chunks if len(c) >= 10)
        if len(cleaned) >= 20:
            return cleaned

    ascii_matches = re.findall(rb"[\x20-\x7e\r\n\t]{12,}", data)
    ascii_chunks = [
        m.decode("latin-1", errors="ignore").strip()
        for m in ascii_matches
        if not m.startswith((b"Root Entry", b"WordDocument", b"Microsoft"))
    ]
    extracted = "\n".join(ascii_chunks).strip()
    if not extracted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not extract readable text from this legacy .doc file. Please convert it to .docx or .pdf and retry.",
        )
    return extracted


def _process_image(data: bytes, filename: str) -> Tuple[bytes, str, int, int]:
    try:
        with Image.open(io.BytesIO(data)) as img:
            img = ImageOps.exif_transpose(img)
            width, height = img.size
            # Downscale excessively large images so uploads stay fast & token-efficient
            max_side = 1600
            if max(width, height) > max_side:
                img.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
                width, height = img.size

            out = io.BytesIO()
            fmt = (img.format or "JPEG").upper()
            if fmt in ("PNG", "WEBP"):
                img.save(out, format=fmt)
                mime = f"image/{fmt.lower()}"
            else:
                if img.mode not in ("RGB", "L"):
                    img = img.convert("RGB")
                img.save(out, format="JPEG", quality=88)
                mime = "image/jpeg"
            return out.getvalue(), mime, width, height
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid or corrupted image file '{filename}': {exc}",
        ) from exc


async def process_upload_file(upload: UploadFile, max_bytes: int) -> ProcessedAttachment:
    filename = sanitize_filename(upload.filename or "upload")
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Unsupported file type '{ext or 'unknown'}'. "
                "Supported formats: Images (PNG, JPG, WEBP, GIF, BMP), PDF, DOC, DOCX, TXT."
            ),
        )

    raw = await upload.read()
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File '{filename}' is empty.",
        )
    if len(raw) > max_bytes:
        max_mb = max_bytes // (1024 * 1024)
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File '{filename}' exceeds the {max_mb} MB upload limit.",
        )

    if ext in IMAGE_EXTENSIONS:
        processed_bytes, mime_type, width, height = _process_image(raw, filename)
        return ProcessedAttachment(
            filename=filename,
            mime_type=mime_type,
            kind="image",
            raw_bytes=processed_bytes,
            size_bytes=len(processed_bytes),
            width=width,
            height=height,
        )

    if ext == ".pdf":
        text, page_count = _extract_pdf_text(raw)
        if not text.strip():
            text = "[This PDF contains no extractable text — it may be scanned or image-based.]"
        return ProcessedAttachment(
            filename=filename,
            mime_type="application/pdf",
            kind="document",
            extracted_text=text,
            size_bytes=len(raw),
            page_count=page_count,
        )

    if ext == ".docx":
        text = _extract_docx_text(raw)
        return ProcessedAttachment(
            filename=filename,
            mime_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            kind="document",
            extracted_text=text or "[Empty DOCX document]",
            size_bytes=len(raw),
        )

    if ext == ".doc":
        text = _extract_doc_text(raw)
        return ProcessedAttachment(
            filename=filename,
            mime_type="application/msword",
            kind="document",
            extracted_text=text,
            size_bytes=len(raw),
        )

    # .txt
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        text = raw.decode("latin-1", errors="ignore")
    return ProcessedAttachment(
        filename=filename,
        mime_type="text/plain",
        kind="document",
        extracted_text=text,
        size_bytes=len(raw),
    )
