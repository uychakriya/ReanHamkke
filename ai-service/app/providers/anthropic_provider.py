"""Claude via the official Anthropic Python SDK."""

from __future__ import annotations

import logging

import anthropic

from .base import ChatMessage, LLMProvider, ProviderError

log = logging.getLogger(__name__)

# Models that accept the server-side refusal fallback (`fallbacks: "default"`).
_FALLBACK_MODELS = frozenset(
    {"claude-fable-5-2", "claude-fable-5-1", "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5"}
)
_FALLBACK_BETA = "server-side-fallback-2026-07-01"


class AnthropicProvider(LLMProvider):
    name = "anthropic"

    def __init__(
        self,
        api_key: str,
        model: str,
        *,
        timeout: float,
        max_tokens: int,
        effort: str | None = "medium",
        refusal_fallback: bool = True,
        client: anthropic.AsyncAnthropic | None = None,
    ) -> None:
        self.model = model
        self.max_tokens = max_tokens
        self.effort = effort
        self.refusal_fallback = refusal_fallback and model in _FALLBACK_MODELS
        self._client = client or anthropic.AsyncAnthropic(
            api_key=api_key, timeout=timeout, max_retries=1
        )

    async def complete(self, system: str, messages: list[ChatMessage]) -> str:
        kwargs: dict = {
            "model": self.model,
            "max_tokens": self.max_tokens,
            "system": system,
            "messages": messages,
        }
        if self.effort:
            kwargs["output_config"] = {"effort": self.effort}
        try:
            if self.refusal_fallback:
                response = await self._client.beta.messages.create(
                    betas=[_FALLBACK_BETA], fallbacks="default", **kwargs
                )
            else:
                response = await self._client.messages.create(**kwargs)
        except anthropic.APITimeoutError as e:
            raise ProviderError("The AI model timed out.") from e
        except anthropic.RateLimitError as e:
            raise ProviderError("The AI model is rate limited; try again shortly.") from e
        except anthropic.APIStatusError as e:
            log.warning("Anthropic API error %s (request id %s)", e.status_code, e.request_id)
            raise ProviderError(f"The AI model returned HTTP {e.status_code}.") from e
        except anthropic.APIConnectionError as e:
            raise ProviderError("Could not reach the AI model.") from e

        if response.stop_reason == "refusal":
            raise ProviderError("The AI model declined to answer this request.")
        text = "".join(b.text for b in response.content if b.type == "text").strip()
        if not text:
            raise ProviderError("The AI model returned an empty reply.")
        if response.stop_reason == "max_tokens":
            log.warning("Anthropic reply hit max_tokens=%s; output may be truncated", self.max_tokens)
        return text

    async def aclose(self) -> None:
        await self._client.close()
