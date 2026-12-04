import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.providers.dev_adapter import DevAdapter

TOKEN = "test-internal-token"

DOCUMENTS = [
    {"type": "SECTION", "id": 11, "title": "Lesson overview",
     "text": "In this lesson you learn the topic particles 은 and 는 and how they set what a sentence is about."},
    {"type": "SECTION", "id": 12, "title": "Grammar pattern",
     "text": "은/는 is the topic particle. It marks what the sentence is about. "
             "Use 는 after a noun that ends in a vowel, like 저 → 저는. "
             "Use 은 after a noun that ends in a consonant, like 선생님 → 선생님은. "
             "은/는 can also show contrast with something else."},
    {"type": "SECTION", "id": 13, "title": "Examples",
     "text": "저는 학생이에요. — I am a student.\n"
             "이것은 책이에요. — This is a book.\n"
             "커피는 좋아요. — Coffee is good (as for coffee)."},
    {"type": "VOCABULARY", "id": 30, "title": "학생", "text": "학생 (haksaeng): student."},
    {"type": "GRAMMAR", "id": 40, "title": "이에요/예요",
     "text": "이에요/예요 means 'to be' in polite speech. Use 이에요 after a consonant and 예요 after a vowel."},
    {"type": "SECTION", "id": 14, "title": "Common mistakes",
     "text": "Do not confuse the subject particles 이/가 with the topic particles. Weather words often take 이/가."},
]


def make_request(**overrides):
    body = {
        "user": {"id": 1, "displayName": "Chakriya"},
        "language": "Korean",
        "level": "Beginner",
        "course": "Basic Korean Grammar",
        "lesson": {"id": 6, "title": "은/는 — Topic and contrast particles", "topic": "GRAMMAR"},
        "selectedText": "저는 학생이에요.",
        "question": "Why do we use 는 in 저는 학생이에요?",
        "intent": "EXPLAIN",
        "history": [],
        "documents": DOCUMENTS,
    }
    body.update(overrides)
    return body


@pytest.fixture
def settings():
    return Settings(_env_file=None, ai_internal_token=TOKEN, ai_provider="dev")


@pytest.fixture
def client(settings):
    with TestClient(create_app(settings, DevAdapter())) as c:
        yield c


@pytest.fixture(autouse=True)
def _isolate_env(monkeypatch):
    # Keep the developer's shell environment (e.g. a real ANTHROPIC_API_KEY) out of the tests.
    for var in ("AI_PROVIDER", "AI_MODEL", "ANTHROPIC_API_KEY", "AI_BASE_URL", "AI_API_KEY", "AI_INTERNAL_TOKEN"):
        monkeypatch.delenv(var, raising=False)
