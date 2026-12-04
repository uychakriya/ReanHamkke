"""Service configuration, read from environment variables (and an optional .env file)."""

from functools import lru_cache
from typing import Annotated

from pydantic import BeforeValidator, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5"


def _blank_to_none(value: object) -> object:
    # docker compose passes unset variables as empty strings (`${AI_MODEL:-}`).
    if isinstance(value, str) and not value.strip():
        return None
    return value


OptStr = Annotated[str | None, BeforeValidator(_blank_to_none)]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Shared secret Spring Boot sends in X-Internal-Token. Unset = every tutor request is rejected.
    ai_internal_token: OptStr = None

    # dev | anthropic | openai-compatible
    ai_provider: OptStr = None
    ai_model: OptStr = None
    anthropic_api_key: OptStr = None
    ai_base_url: OptStr = None
    ai_api_key: OptStr = None

    # Anthropic-specific tuning: effort (low|medium|high|xhigh|max) and server-side refusal fallback.
    ai_effort: str = "medium"
    ai_refusal_fallback: bool = True

    ai_timeout_seconds: float = Field(default=30.0, gt=0)
    ai_max_tokens: int = Field(default=4000, ge=256)

    retrieval_top_k: int = Field(default=4, ge=1, le=10)
    history_turns: int = Field(default=6, ge=0, le=20)


@lru_cache
def get_settings() -> Settings:
    return Settings()
