"""Provider interfaces."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Literal, TypedDict


class ChatMessage(TypedDict):
    role: Literal["user", "assistant"]
    content: str


class ProviderError(Exception):
    """The upstream model call failed (timeout, HTTP error, empty/refused output)."""


class Provider(ABC):
    name: str
    model: str
    dev_adapter: bool = False

    async def aclose(self) -> None:  # pragma: no cover - default no-op
        return None


class LLMProvider(Provider):
    """A provider backed by a real language model."""

    @abstractmethod
    async def complete(self, system: str, messages: list[ChatMessage]) -> str:
        """Return the model's text reply. Raise ProviderError on failure."""


class Draft:
    """An answer before labelling: lesson-grounded part, AI-generated extras, cited sources."""

    __slots__ = ("lesson_based", "ai_generated", "practice_question", "source_ids")

    def __init__(
        self,
        lesson_based: str | None,
        ai_generated: str | None = None,
        practice_question: str | None = None,
        source_ids: list[tuple[str, int]] | None = None,
    ) -> None:
        self.lesson_based = lesson_based
        self.ai_generated = ai_generated
        self.practice_question = practice_question
        self.source_ids = source_ids or []
