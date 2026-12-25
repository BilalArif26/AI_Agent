from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_FILE = BACKEND_DIR / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "NovaChat AI"
    environment: str = "development"
    frontend_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # AI Provider Keys (read exclusively on backend)
    gemini_api_key: str = ""
    gemini_image_model: str = "gemini-3.1-flash-image"
    groq_api_key: str = ""

    # Supabase Configuration
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""

    # Usage Limits
    usage_limit_requests: int = 20
    usage_window_hours: int = 3

    # Upload Limits
    max_upload_size_mb: int = 15

    # Storage directory for temporary generated files
    storage_dir: Path = BACKEND_DIR / "storage"

    @property
    def cors_origins(self) -> List[str]:
        origins = [o.strip() for o in self.frontend_origins.split(",") if o.strip()]
        return origins or ["http://localhost:5173"]

    @property
    def max_upload_bytes(self) -> int:
        return max(1, self.max_upload_size_mb) * 1024 * 1024

    def is_placeholder(self, value: str) -> bool:
        v = (value or "").strip().lower()
        if not v:
            return True
        placeholders = (
            "your_",
            "placeholder",
            "change_me",
            "example",
            "your-project-ref",
        )
        return any(token in v for token in placeholders)

    @property
    def has_gemini_key(self) -> bool:
        return not self.is_placeholder(self.gemini_api_key)

    @property
    def has_groq_key(self) -> bool:
        return not self.is_placeholder(self.groq_api_key)

    @property
    def has_supabase(self) -> bool:
        return (
            not self.is_placeholder(self.supabase_url)
            and not self.is_placeholder(self.supabase_anon_key)
        )

    @property
    def has_supabase_service_role(self) -> bool:
        return (
            self.has_supabase
            and not self.is_placeholder(self.supabase_service_role_key)
        )

    def missing_secrets(self) -> List[dict]:
        missing: List[dict] = []
        if not self.has_gemini_key:
            missing.append(
                {
                    "key": "GEMINI_API_KEY",
                    "scope": "backend/.env",
                    "reason": "Required for Google Gemini models and image generation.",
                }
            )
        if not self.has_groq_key:
            missing.append(
                {
                    "key": "GROQ_API_KEY",
                    "scope": "backend/.env",
                    "reason": "Required for Groq Llama / GPT-OSS models.",
                }
            )
        if not self.has_supabase:
            missing.append(
                {
                    "key": "SUPABASE_URL & SUPABASE_ANON_KEY",
                    "scope": "backend/.env & frontend/.env",
                    "reason": "Required for Supabase Authentication, chat history, and usage tracking.",
                }
            )
        if not self.has_supabase_service_role:
            missing.append(
                {
                    "key": "SUPABASE_SERVICE_ROLE_KEY",
                    "scope": "backend/.env",
                    "reason": "Recommended for server-side quota enforcement and protected tier checks.",
                }
            )
        return missing


@lru_cache
def get_settings() -> Settings:
    import os
    from pathlib import Path

    settings = Settings()
    if os.getenv("VERCEL"):
        settings.storage_dir = Path("/tmp/storage")
    settings.storage_dir.mkdir(parents=True, exist_ok=True)
    return settings
