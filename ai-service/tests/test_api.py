from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.providers.base import LLMProvider, ProviderError

from .conftest import TOKEN, make_request


def test_health_reports_dev_adapter(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "provider": "dev-adapter", "model": "none", "devAdapter": True}


def test_answer_requires_internal_token(client):
    assert client.post("/v1/tutor/answer", json=make_request()).status_code == 401
    r = client.post("/v1/tutor/answer", json=make_request(), headers={"X-Internal-Token": "wrong"})
    assert r.status_code == 401
    assert r.json()["error"] == "UNAUTHORIZED"


def test_answer_rejected_when_token_not_configured():
    s = Settings(_env_file=None, ai_internal_token=None, ai_provider="dev")
    with TestClient(create_app(s)) as c:
        r = c.post("/v1/tutor/answer", json=make_request(), headers={"X-Internal-Token": ""})
        assert r.status_code == 401


def test_validation_limits(client):
    h = {"X-Internal-Token": TOKEN}
    assert client.post("/v1/tutor/answer", json=make_request(question="x" * 1001), headers=h).status_code == 422
    docs = [{"type": "SECTION", "id": i, "title": "t", "text": "x"} for i in range(51)]
    r = client.post("/v1/tutor/answer", json=make_request(documents=docs), headers=h)
    assert r.status_code == 422
    assert r.json()["fieldErrors"]


def test_dev_adapter_grounded_answer_for_topic_particle(client):
    r = client.post("/v1/tutor/answer", json=make_request(), headers={"X-Internal-Token": TOKEN})
    assert r.status_code == 200
    body = r.json()
    assert set(body) == {"lessonBased", "aiGenerated", "practiceQuestion", "sourceIds", "provider", "model", "devAdapter"}
    assert body["provider"] == "dev-adapter" and body["devAdapter"] is True
    assert body["aiGenerated"] is None
    sources = [(s["type"], s["id"]) for s in body["sourceIds"]]
    # The example sentence and the grammar-pattern explanation are both cited.
    assert ("SECTION", 13) in sources
    assert ("SECTION", 12) in sources
    # lessonBased quotes the lesson's own explanation, not invented text.
    assert "topic particle" in body["lessonBased"]
    assert "Use 는 after a noun that ends in a vowel" in body["lessonBased"]
    assert "Development adapter: no AI model is configured" in body["lessonBased"]


def test_dev_adapter_is_honest_when_nothing_matches(client):
    r = client.post(
        "/v1/tutor/answer",
        json=make_request(question="Quantum chromodynamics?", selectedText=None, intent="ASK"),
        headers={"X-Internal-Token": TOKEN},
    )
    body = r.json()
    assert body["sourceIds"] == []
    assert "couldn't find" in body["lessonBased"]


class _FailingProvider(LLMProvider):
    name = "openai-compatible"
    model = "test"

    async def complete(self, system, messages):
        raise ProviderError("The AI model timed out.")


def test_provider_error_maps_to_502(settings):
    with TestClient(create_app(settings, _FailingProvider())) as c:
        r = c.post("/v1/tutor/answer", json=make_request(), headers={"X-Internal-Token": TOKEN})
    assert r.status_code == 502
    assert r.json()["error"] == "AI_PROVIDER_ERROR"
    assert r.json()["message"] == "The AI model timed out."
