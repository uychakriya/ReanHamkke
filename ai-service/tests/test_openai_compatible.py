import asyncio
import json

import httpx
from fastapi.testclient import TestClient

from app.main import create_app
from app.providers.base import ProviderError
from app.providers.openai_compatible import OpenAICompatibleProvider

from .conftest import TOKEN, make_request


def _provider(handler, base_url="http://vllm:8000/v1"):
    return OpenAICompatibleProvider(
        base_url, "qwen-test", api_key="secret", timeout=5, max_tokens=500,
        transport=httpx.MockTransport(handler),
    )


def test_openai_compatible_end_to_end(settings):
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["auth"] = request.headers.get("authorization")
        seen["body"] = json.loads(request.content)
        content = json.dumps({
            "lessonBased": "는 is the topic particle; 저 ends in a vowel so it takes 는.",
            "aiGenerated": "Another example: 친구는 의사예요. (My friend is a doctor.)",
            "practiceQuestion": "Fill in: 선생님__ 한국 사람이에요.",
            "sourceIds": [{"type": "SECTION", "id": 12}],
        }, ensure_ascii=False)
        return httpx.Response(200, json={"choices": [{"message": {"role": "assistant", "content": content}}]})

    with TestClient(create_app(settings, _provider(handler))) as c:
        r = c.post("/v1/tutor/answer", json=make_request(), headers={"X-Internal-Token": TOKEN})

    assert r.status_code == 200
    body = r.json()
    assert seen["url"] == "http://vllm:8000/v1/chat/completions"
    assert seen["auth"] == "Bearer secret"
    assert seen["body"]["model"] == "qwen-test"
    assert seen["body"]["messages"][0]["role"] == "system"
    assert "Why do we use 는" in seen["body"]["messages"][-1]["content"]
    assert body["provider"] == "openai-compatible" and body["model"] == "qwen-test" and body["devAdapter"] is False
    assert body["sourceIds"] == [{"type": "SECTION", "id": 12}]
    assert body["aiGenerated"].startswith("Another example")
    assert body["practiceQuestion"]


def test_openai_compatible_http_error_is_provider_error():
    p = _provider(lambda req: httpx.Response(500, text="boom"), base_url="http://vllm:8000")
    try:
        asyncio.run(p.complete("sys", [{"role": "user", "content": "hi"}]))
    except ProviderError as e:
        assert "500" in str(e)
    else:
        raise AssertionError("expected ProviderError")


def test_openai_compatible_timeout_is_provider_error():
    def handler(request):
        raise httpx.ReadTimeout("slow", request=request)

    p = _provider(handler)
    try:
        asyncio.run(p.complete("sys", [{"role": "user", "content": "hi"}]))
    except ProviderError as e:
        assert "timed out" in str(e)
    else:
        raise AssertionError("expected ProviderError")
