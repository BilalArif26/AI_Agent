"""FastAPI entry point for NovaChat AI backend."""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import auth, chat, chats, files, generate, health, models, usage
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title=f"{settings.app_name} API",
    version="1.0.0",
    description=(
        "Full-stack AI chatbot backend integrating Google Gemini (google-genai), "
        "Groq (groq), Supabase Auth & PostgreSQL, document parsing, and real file/image generation."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(set(settings.cors_origins + ["https://aiagent-six-xi.vercel.app"])),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "X-Generated-Filename", "Retry-After"],
)

API_PREFIX = "/api"
app.include_router(health.router, prefix=API_PREFIX)
app.include_router(models.router, prefix=API_PREFIX)
app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(chats.router, prefix=API_PREFIX)
app.include_router(chat.router, prefix=API_PREFIX)
app.include_router(files.router, prefix=API_PREFIX)
app.include_router(usage.router, prefix=API_PREFIX)
app.include_router(generate.router, prefix=API_PREFIX)


@app.get("/")
async def root():
    return {
        "name": f"{settings.app_name} API",
        "status": "running",
        "docs": "/docs",
        "health": "/api/health",
    }
