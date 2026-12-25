from __future__ import annotations

import io
from datetime import datetime, timedelta, timezone

import pytest
from docx import Document
from fastapi.testclient import TestClient
from PIL import Image
from pypdf import PdfReader
from starlette.datastructures import UploadFile

from app.core.models_catalog import can_user_access_model, get_model_spec
from app.main import app
from app.services.file_generator import generate_docx_bytes, generate_pdf_bytes
from app.services.file_processor import process_upload_file
from app.services.usage_service import compute_usage_status

client = TestClient(app)


def test_root_and_health():
    r = client.get("/")
    assert r.status_code == 200
    assert "NovaChat AI" in r.json()["name"]

    h = client.get("/api/health")
    assert h.status_code == 200
    body = h.json()
    assert body["status"] == "ok"
    assert body["usage_policy"]["limit"] == 20
    assert body["usage_policy"]["window_hours"] == 3


def test_models_catalog_has_free_and_locked_models():
    r = client.get("/api/models")
    assert r.status_code == 200
    data = r.json()
    models = data["models"]
    assert len(models) >= 8
    providers = {m["provider"] for m in models}
    assert providers == {"gemini", "groq"}
    assert any(not m["locked"] for m in models)
    assert any(m["locked"] and m["tier"] == "pro" for m in models)

    # Free user cannot access Pro models
    pro_model = get_model_spec("gemini-4-neon")
    assert pro_model is not None
    assert not can_user_access_model(pro_model, "free")
    assert can_user_access_model(pro_model, "pro")

    free_model = get_model_spec("gemini-3.8-flash")
    assert free_model is not None
    assert can_user_access_model(free_model, "free")


@pytest.mark.parametrize(
    "method,path",
    [
        ("GET", "/api/auth/me"),
        ("GET", "/api/chats"),
        ("GET", "/api/usage"),
        ("POST", "/api/chat"),
        ("POST", "/api/files/parse"),
        ("POST", "/api/generate/pdf"),
        ("POST", "/api/generate/docx"),
        ("POST", "/api/generate/image"),
    ],
)
def test_private_endpoints_require_auth(method: str, path: str):
    resp = client.request(method, path)
    assert resp.status_code == 401


def test_real_pdf_generation_and_parsing():
    md = """## Executive Summary
NovaChat AI produces **real** downloadable PDF documents.

- Point one with `inline code`
- Point two with *italics*

| Feature | Status |
| --- | --- |
| ReportLab | Active |
| python-docx | Active |
"""
    pdf_bytes, filename = generate_pdf_bytes("Quarterly Report", md, subtitle="Q4 Overview")
    assert filename == "quarterly_report.pdf"
    assert pdf_bytes.startswith(b"%PDF-")

    reader = PdfReader(io.BytesIO(pdf_bytes))
    assert len(reader.pages) >= 1
    extracted = reader.pages[0].extract_text()
    assert "Quarterly Report" in extracted
    assert "Executive Summary" in extracted


def test_real_docx_generation_and_parsing():
    md = """# Architecture Notes
System combines **FastAPI** and **React**.

1. Authenticate via Supabase
2. Route to Gemini or Groq
"""
    docx_bytes, filename = generate_docx_bytes("Tech Spec", md, subtitle="Version 1.0")
    assert filename == "tech_spec.docx"
    assert docx_bytes[:4] == b"PK\x03\x04"

    doc = Document(io.BytesIO(docx_bytes))
    full_text = "\n".join(p.text for p in doc.paragraphs)
    assert "Tech Spec" in full_text
    assert "Architecture Notes" in full_text


@pytest.mark.asyncio
async def test_file_processor_txt_image_and_pdf():
    # TXT
    txt_file = UploadFile(filename="notes.txt", file=io.BytesIO(b"Hello NovaChat"))
    att = await process_upload_file(txt_file, 10 * 1024 * 1024)
    assert att.kind == "document"
    assert att.extracted_text == "Hello NovaChat"

    # PNG Image
    img = Image.new("RGB", (64, 64), color=(66, 133, 244))
    img_buf = io.BytesIO()
    img.save(img_buf, format="PNG")
    img_buf.seek(0)
    img_file = UploadFile(filename="sample.png", file=img_buf)
    img_att = await process_upload_file(img_file, 10 * 1024 * 1024)
    assert img_att.kind == "image"
    assert img_att.width == 64
    assert img_att.height == 64
    assert img_att.raw_bytes is not None

    # PDF roundtrip
    pdf_bytes, _ = generate_pdf_bytes("Sample PDF", "Testing PDF extraction.")
    pdf_file = UploadFile(filename="sample.pdf", file=io.BytesIO(pdf_bytes))
    pdf_att = await process_upload_file(pdf_file, 10 * 1024 * 1024)
    assert pdf_att.kind == "document"
    assert pdf_att.page_count == 1
    assert "Sample PDF" in pdf_att.extracted_text


def test_usage_rolling_window_calculation():
    now = datetime(2026, 12, 25, 12, 0, 0, tzinfo=timezone.utc)
    # 20 requests inside last 3 hours, 5 older than 3 hours
    recent = [now - timedelta(minutes=10 + i * 5) for i in range(20)]
    old = [now - timedelta(hours=3, minutes=5 + i) for i in range(5)]

    status = compute_usage_status(recent + old, limit=20, window_hours=3, now=now)
    assert status["used"] == 20
    assert status["remaining"] == 0
    assert status["is_exhausted"] is True
    assert status["reset_at"] is not None
    assert status["reset_in_seconds"] > 0

    # Once earliest request ages past 3 hours, 1 slot opens
    later = now + timedelta(minutes=80)
    status_later = compute_usage_status(recent + old, limit=20, window_hours=3, now=later)
    assert status_later["remaining"] > 0
    assert status_later["is_exhausted"] is False
