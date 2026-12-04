# ReanHamkke AI Tutor service

FastAPI service that Spring Boot calls (never the browser). Flow per request:
**retrieve** the curated lesson documents Spring Boot sends → **generate** with the configured
provider → **label** (`lessonBased` grounded + cited, `aiGenerated` extras, optional `practiceQuestion`).
Contract: `docs/api-contract.md` → "Internal: Spring Boot → FastAPI".

| Endpoint | Notes |
|---|---|
| `POST /v1/tutor/answer` | Header `X-Internal-Token` must equal `AI_INTERNAL_TOKEN` (401 otherwise). 422 on invalid input, 502 on provider failure. |
| `GET /health` | `{ status, provider, model, devAdapter }` |

## Run locally
Python refuses to create a venv inside a path that contains `:` (this repo lives under
`Personal Web:App`), so the venv lives outside the repo and `.venv` is a symlink to it:
```bash
cd ai-service
python3 -m venv ~/.venvs/reanhamkke-ai-service && ln -sfn ~/.venvs/reanhamkke-ai-service .venv
.venv/bin/pip install -r requirements.txt
AI_INTERNAL_TOKEN=change-me .venv/bin/uvicorn app.main:app --reload --port 8000
.venv/bin/pytest -q
```
(In a path without `:` a plain `python3 -m venv .venv` works.) Docker: `docker build -t reanhamkke-ai ai-service`.

## Configuration (env vars; `.env` and `../.env` are read too)
| Variable | Default | Meaning |
|---|---|---|
| `AI_INTERNAL_TOKEN` | – | Shared secret with Spring Boot. Unset = all tutor requests rejected. |
| `AI_PROVIDER` | auto | `dev`, `anthropic`, or `openai-compatible`. Empty: `anthropic` if `ANTHROPIC_API_KEY` is set, else `dev`. |
| `AI_MODEL` | `claude-opus-5-5` (anthropic) | Model id. Required for `openai-compatible`. |
| `ANTHROPIC_API_KEY` | – | Required for `anthropic`; missing → dev adapter. |
| `AI_BASE_URL`, `AI_API_KEY` | – | OpenAI-compatible / vLLM endpoint (`http://host:8000` or `http://host:8000/v1`) and optional bearer key. |
| `AI_EFFORT` | `medium` | Anthropic `output_config.effort` (`low`…`max`; empty to omit for models without effort). |
| `AI_REFUSAL_FALLBACK` | `true` | Anthropic server-side refusal fallback (`fallbacks: "default"`) on models that support it. |
| `AI_TIMEOUT_SECONDS` | `30` | Upstream timeout; failures return 502. |
| `AI_MAX_TOKENS` | `4000` | Max output tokens. |
| `RETRIEVAL_TOP_K` | `4` | Documents passed to the model. |
| `HISTORY_TURNS` | `6` | Conversation turns included. |

The active provider is logged at startup.

## Development adapter
With no LLM configured the service uses `dev-adapter`: it quotes the retrieved lesson passages
that match the question/selection, cites them in `sourceIds`, sets `aiGenerated` to null and adds
a note that no AI model is configured. `devAdapter: true` in every response and in `/health`.

## Layout
`app/retrieval.py` – `Retriever` protocol + `LexicalRetriever` (BM25-style over English words and
Hangul character n-grams, boost for documents containing the selected text). A pgvector retriever
can be added by implementing `Retriever`. `app/providers/` – `anthropic_provider`,
`openai_compatible`, `dev_adapter`, `factory`. `app/tutor.py` – prompt, JSON parsing (falls back
to plain text in `lessonBased` with no sources), labelling.
