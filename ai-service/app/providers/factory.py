"""Choose the active provider from configuration."""

from __future__ import annotations

import logging

from ..config import DEFAULT_ANTHROPIC_MODEL, Settings
from .anthropic_provider import AnthropicProvider
from .base import Provider
from .dev_adapter import DevAdapter
from .openai_compatible import OpenAICompatibleProvider

log = logging.getLogger(__name__)


def build_provider(settings: Settings) -> Provider:
    choice = (settings.ai_provider or "").strip().lower()
    if not choice:
        choice = "anthropic" if settings.anthropic_api_key else "dev"

    if choice == "anthropic":
        if not settings.anthropic_api_key:
            log.warning("AI_PROVIDER=anthropic but ANTHROPIC_API_KEY is not set; using the dev adapter")
            return DevAdapter()
        return AnthropicProvider(
            settings.anthropic_api_key,
            settings.ai_model or DEFAULT_ANTHROPIC_MODEL,
            timeout=settings.ai_timeout_seconds,
            max_tokens=settings.ai_max_tokens,
            effort=settings.ai_effort or None,
            refusal_fallback=settings.ai_refusal_fallback,
        )

    if choice in ("openai-compatible", "openai_compatible", "vllm"):
        if not settings.ai_base_url or not settings.ai_model:
            log.warning("AI_PROVIDER=openai-compatible needs AI_BASE_URL and AI_MODEL; using the dev adapter")
            return DevAdapter()
        return OpenAICompatibleProvider(
            settings.ai_base_url,
            settings.ai_model,
            api_key=settings.ai_api_key,
            timeout=settings.ai_timeout_seconds,
            max_tokens=settings.ai_max_tokens,
        )

    if choice not in ("dev", "dev-adapter"):
        log.warning("Unknown AI_PROVIDER=%r; using the dev adapter", settings.ai_provider)
    return DevAdapter()
