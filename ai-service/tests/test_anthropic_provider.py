import asyncio
from types import SimpleNamespace

import pytest

from app.providers.anthropic_provider import AnthropicProvider
from app.providers.base import ProviderError


class _FakeMessages:
    def __init__(self, response):
        self.response = response
        self.calls = []

    async def create(self, **kwargs):
        self.calls.append(kwargs)
        return self.response


def _client(response):
    msgs = _FakeMessages(response)
    return SimpleNamespace(messages=msgs, beta=SimpleNamespace(messages=msgs), close=None), msgs


def _response(text, stop_reason="end_turn"):
    return SimpleNamespace(stop_reason=stop_reason, content=[SimpleNamespace(type="text", text=text)])


def test_anthropic_request_shape_and_text():
    client, msgs = _client(_response('{"lessonBased": "ok"}'))
    p = AnthropicProvider("k", "claude-opus-5-5", timeout=30, max_tokens=1000, client=client)
    out = asyncio.run(p.complete("sys", [{"role": "user", "content": "hi"}]))
    assert out == '{"lessonBased": "ok"}'
    call = msgs.calls[0]
    assert call["model"] == "claude-opus-5-5" and call["system"] == "sys"
    assert call["output_config"] == {"effort": "medium"}
    assert call["fallbacks"] == "default" and call["betas"] == ["server-side-fallback-2026-07-01"]
    assert "thinking" not in call


def test_anthropic_refusal_is_provider_error():
    client, _ = _client(_response("", stop_reason="refusal"))
    p = AnthropicProvider("k", "claude-opus-5-5", timeout=30, max_tokens=1000, client=client)
    with pytest.raises(ProviderError):
        asyncio.run(p.complete("sys", [{"role": "user", "content": "hi"}]))
