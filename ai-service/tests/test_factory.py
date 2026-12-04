from app.config import Settings
from app.providers import build_provider


def _s(**kw):
    return Settings(_env_file=None, **kw)


def test_defaults_to_dev_adapter():
    p = build_provider(_s())
    assert p.name == "dev-adapter" and p.dev_adapter


def test_anthropic_without_key_falls_back_to_dev():
    assert build_provider(_s(ai_provider="anthropic")).dev_adapter


def test_anthropic_with_key_uses_default_model():
    p = build_provider(_s(ai_provider="anthropic", anthropic_api_key="sk-test"))
    assert p.name == "anthropic" and p.model == "claude-opus-5-5" and not p.dev_adapter


def test_openai_compatible_requires_base_url_and_model():
    assert build_provider(_s(ai_provider="openai-compatible", ai_model="m")).dev_adapter
    p = build_provider(_s(ai_provider="openai-compatible", ai_base_url="http://x/v1", ai_model="m", ai_model_unused=""))
    assert p.name == "openai-compatible"


def test_blank_env_values_are_ignored(monkeypatch):
    monkeypatch.setenv("AI_MODEL", "")
    monkeypatch.setenv("AI_PROVIDER", "")
    assert build_provider(_s()).dev_adapter
