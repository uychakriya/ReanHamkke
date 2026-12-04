"""Any OpenAI-compatible chat completions endpoint (e.g. a self-hosted vLLM server)."""

from __future__ import annotations

import httpx

from .base import ChatMessage, LLMProvider, ProviderError


class OpenAICompatibleProvider(LLMProvider):
    name = "openai-compatible"

    def __init__(
        self,
        base_url: str,
        model: str,
        *,
        api_key: str | None,
        timeout: float,
        max_tokens: int,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.model = model
        self.max_tokens = max_tokens
        base = base_url.rstrip("/")
        # Accept both "http://host:8000" and "http://host:8000/v1" (the vLLM convention).
        self._path = "/chat/completions" if base.endswith("/v1") else "/v1/chat/completions"
        headers = {"Content-Type": "application/json"}
        if api_key:
            headers["Authorization"] = f"Bearer {api_key}"
        self._client = httpx.AsyncClient(
            base_url=base, headers=headers, timeout=timeout, transport=transport
        )

    async def complete(self, system: str, messages: list[ChatMessage]) -> str:
        body = {
            "model": self.model,
            "messages": [{"role": "system", "content": system}, *messages],
            "max_tokens": self.max_tokens,
            "temperature": 0.3,
        }
        try:
            resp = await self._client.post(self._path, json=body)
        except httpx.TimeoutException as e:
            raise ProviderError("The AI model timed out.") from e
        except httpx.HTTPError as e:
            raise ProviderError("Could not reach the AI model.") from e
        if resp.status_code >= 400:
            raise ProviderError(f"The AI model returned HTTP {resp.status_code}.")
        try:
            data = resp.json()
            content = data["choices"][0]["message"]["content"]
        except (ValueError, KeyError, IndexError, TypeError) as e:
            raise ProviderError("The AI model returned an unexpected response.") from e
        if not isinstance(content, str) or not content.strip():
            raise ProviderError("The AI model returned an empty reply.")
        return content.strip()

    async def aclose(self) -> None:
        await self._client.aclose()
