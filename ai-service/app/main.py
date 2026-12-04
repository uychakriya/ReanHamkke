"""FastAPI entry point for the ReanHamkke AI Tutor service."""

from __future__ import annotations

import asyncio
import hmac
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .config import Settings, get_settings
from .providers import Provider, ProviderError, build_provider
from .schemas import HealthResponse, TutorRequest, TutorResponse
from .tutor import Tutor

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("ai-service")


def _error(status: int, error: str, message: str, request: Request, **extra) -> JSONResponse:
    body = {
        "status": status,
        "error": error,
        "message": message,
        "path": request.url.path,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        **extra,
    }
    return JSONResponse(status_code=status, content=body)


def create_app(settings: Settings | None = None, provider: Provider | None = None) -> FastAPI:
    settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        active = provider or build_provider(settings)
        app.state.tutor = Tutor(active, settings)
        log.info(
            "AI provider active: %s (model=%s, devAdapter=%s)",
            active.name, active.model, active.dev_adapter,
        )
        if not settings.ai_internal_token:
            log.warning("AI_INTERNAL_TOKEN is not set: every /v1/tutor/answer request will be rejected")
        yield
        await active.aclose()

    app = FastAPI(title="ReanHamkke AI Tutor", version="1.0.0", lifespan=lifespan)

    def require_internal_token(x_internal_token: str | None = Header(default=None)) -> None:
        expected = settings.ai_internal_token
        if not expected or not x_internal_token or not hmac.compare_digest(
            x_internal_token.encode(), expected.encode()
        ):
            raise HTTPException(status_code=401, detail="Missing or invalid X-Internal-Token")

    @app.exception_handler(HTTPException)
    async def http_error(request: Request, exc: HTTPException):
        code = {401: "UNAUTHORIZED", 404: "NOT_FOUND", 405: "METHOD_NOT_ALLOWED"}.get(exc.status_code, "ERROR")
        return _error(exc.status_code, code, str(exc.detail), request)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError):
        field_errors = [
            {"field": ".".join(str(p) for p in e["loc"] if p != "body"), "message": e["msg"]}
            for e in exc.errors()
        ]
        return _error(422, "VALIDATION_FAILED", "Invalid tutor request", request, fieldErrors=field_errors)

    @app.exception_handler(ProviderError)
    async def provider_error(request: Request, exc: ProviderError):
        log.warning("Provider error: %s", exc)
        return _error(502, "AI_PROVIDER_ERROR", str(exc), request)

    @app.get("/health", response_model=HealthResponse)
    async def health(request: Request) -> HealthResponse:
        p = request.app.state.tutor.provider
        return HealthResponse(status="ok", provider=p.name, model=p.model, devAdapter=p.dev_adapter)

    @app.post(
        "/v1/tutor/answer",
        response_model=TutorResponse,
        dependencies=[Depends(require_internal_token)],
    )
    async def tutor_answer(body: TutorRequest, request: Request) -> TutorResponse:
        tutor: Tutor = request.app.state.tutor
        try:
            # Hard ceiling on top of the provider's own HTTP timeout.
            return await asyncio.wait_for(tutor.answer(body), timeout=settings.ai_timeout_seconds + 5)
        except TimeoutError as e:
            raise ProviderError("The AI model timed out.") from e

    return app


app = create_app()
