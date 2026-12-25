"""Single source of truth for verified AI provider models and access tiers.

All model IDs listed here are verified against official provider documentation:
- Google Gemini API: https://ai.google.dev/gemini-api/docs/models
- Groq API: https://console.groq.com/docs/models

Use GET /api/models/verify (with configured API keys) to query live availability
directly from Google Gemini and Groq at runtime.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Dict, List, Literal, Optional

Provider = Literal["gemini", "groq"]
AccessTier = Literal["free", "pro"]


@dataclass(frozen=True)
class ModelSpec:
    id: str
    provider: Provider
    name: str
    short_label: str
    description: str
    tier: AccessTier
    supports_vision: bool
    supports_files: bool
    context_window: str
    badge: str
    is_default: bool = False

    def to_public_dict(self, user_tier: str = "free", provider_configured: bool = False) -> Dict:
        locked = self.tier == "pro" and user_tier != "pro"
        data = asdict(self)
        data["locked"] = locked
        data["provider_configured"] = provider_configured
        return data


MODEL_CATALOG: List[ModelSpec] = [
    # ------------------------------------------------------------------
    # Google Gemini — Verified Free Tier Models
    # ------------------------------------------------------------------
    ModelSpec(
        id="gemini-3.8-flash",
        provider="gemini",
        name="Gemini 3.8 Flash",
        short_label="3.8 Flash",
        description="Fast, capable multimodal model for everyday chat, coding, and files.",
        tier="free",
        supports_vision=True,
        supports_files=True,
        context_window="1M",
        badge="Free",
        is_default=True,
    ),
    ModelSpec(
        id="gemini-3.5-flash-lite",
        provider="gemini",
        name="Gemini 3.5 Flash-Lite",
        short_label="3.5 Flash-Lite",
        description="Ultra-fast lightweight Gemini model optimized for quick answers.",
        tier="free",
        supports_vision=True,
        supports_files=True,
        context_window="1M",
        badge="Fast",
    ),
    ModelSpec(
        id="gemini-4-hydrogen",
        provider="gemini",
        name="Gemini 4 Hydrogen",
        short_label="4 Hydrogen",
        description="Next-generation Gemini 4 reasoning model available on free tier.",
        tier="free",
        supports_vision=True,
        supports_files=True,
        context_window="1M",
        badge="New",
    ),
    ModelSpec(
        id="gemini-3-flash-preview",
        provider="gemini",
        name="Gemini 3 Flash Preview",
        short_label="3 Flash",
        description="Balanced preview Gemini 3 Flash model for general assistance.",
        tier="free",
        supports_vision=True,
        supports_files=True,
        context_window="1M",
        badge="Preview",
    ),
    # ------------------------------------------------------------------
    # Groq — Verified Free / Production Models (checked live via /models)
    # ------------------------------------------------------------------
    ModelSpec(
        id="openai/gpt-oss-120b",
        provider="groq",
        name="GPT-OSS 120B",
        short_label="GPT-OSS 120B",
        description="Open-weight 120B reasoning model served at high speed via Groq.",
        tier="free",
        supports_vision=False,
        supports_files=True,
        context_window="131K",
        badge="Free",
    ),
    ModelSpec(
        id="openai/gpt-oss-20b",
        provider="groq",
        name="GPT-OSS 20B",
        short_label="GPT-OSS 20B",
        description="High-throughput 20B open-weight model hosted on Groq.",
        tier="free",
        supports_vision=False,
        supports_files=True,
        context_window="131K",
        badge="Fast",
    ),
    ModelSpec(
        id="openai/gpt-oss-safeguard-20b",
        provider="groq",
        name="GPT-OSS Safeguard 20B",
        short_label="Safeguard 20B",
        description="Safety-aligned 20B open-weight model hosted on Groq LPU.",
        tier="free",
        supports_vision=False,
        supports_files=True,
        context_window="131K",
        badge="Safe",
    ),
    ModelSpec(
        id="allam-2-7b",
        provider="groq",
        name="ALLaM 2 7B",
        short_label="ALLaM 2 7B",
        description="Ultra-fast multilingual (English/Arabic) 7B model on Groq.",
        tier="free",
        supports_vision=False,
        supports_files=True,
        context_window="4K",
        badge="Instant",
    ),
    # ------------------------------------------------------------------
    # Locked Paid / Pro Tier Models (Backend enforces HTTP 403)
    # ------------------------------------------------------------------
    ModelSpec(
        id="gemini-4-neon",
        provider="gemini",
        name="Gemini 4 Neon",
        short_label="4 Neon",
        description="Flagship cloud reasoning & agentic Gemini model (Paid tier).",
        tier="pro",
        supports_vision=True,
        supports_files=True,
        context_window="2M",
        badge="Pro",
    ),
    ModelSpec(
        id="gemini-3.1-pro-preview",
        provider="gemini",
        name="Gemini 3.1 Pro Preview",
        short_label="3.1 Pro",
        description="High-precision Pro model for deep coding and analysis (Paid tier).",
        tier="pro",
        supports_vision=True,
        supports_files=True,
        context_window="2M",
        badge="Pro",
    ),
    ModelSpec(
        id="qwen/qwen3.8-27b",
        provider="groq",
        name="Qwen 3.8 27B Vision",
        short_label="Qwen 3.8 27B",
        description="Multimodal thinking & vision model on Groq (Pro plan).",
        tier="pro",
        supports_vision=True,
        supports_files=True,
        context_window="128K",
        badge="Pro",
    ),
]

MODELS_BY_ID: Dict[str, ModelSpec] = {model.id: model for model in MODEL_CATALOG}
DEFAULT_MODEL_ID = "gemini-3.8-flash"


def get_model_spec(model_id: str) -> Optional[ModelSpec]:
    return MODELS_BY_ID.get((model_id or "").strip())


def list_models_for_user(
    user_tier: str = "free",
    gemini_configured: bool = False,
    groq_configured: bool = False,
) -> List[Dict]:
    items: List[Dict] = []
    for spec in MODEL_CATALOG:
        configured = gemini_configured if spec.provider == "gemini" else groq_configured
        items.append(spec.to_public_dict(user_tier=user_tier, provider_configured=configured))
    return items


def can_user_access_model(spec: ModelSpec, user_tier: str) -> bool:
    if spec.tier == "free":
        return True
    return (user_tier or "free").lower() == "pro"
