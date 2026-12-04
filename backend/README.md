# ReanHamkke backend

Spring Boot 3.3 (Java 21) modular monolith: auth, curriculum, practice/scoring, progress, vocabulary (SM-2),
AI Tutor proxy, admin and media. REST contract: [`../docs/api-contract.md`](../docs/api-contract.md).

## Run
```bash
./mvnw spring-boot:run          # http://localhost:8080, Swagger UI at /swagger-ui.html, health at /actuator/health
./mvnw verify                   # unit + integration tests (needs the reanhamkke_test database, see below)
```
Requires PostgreSQL (default `jdbc:postgresql://localhost:5432/reanhamkke`, user `macbook`, empty password).
Flyway creates the schema; on first start the seeder loads the demonstration Korean curriculum
(`src/main/resources/seed/*.json`), the accounts `learner@reanhamkke.dev / Learner123!` and
`admin@reanhamkke.dev / Admin123!`, and a realistic history for the learner. The seeder is idempotent; while
`SEED_KEEP_DEMO_FRESH=true` it shifts the demo learner's dated records forward so the streak stays current.

Integration tests use a separate database that is **cleaned on every run**:
`psql -d postgres -c 'CREATE DATABASE reanhamkke_test'` (override with `TEST_DB_URL`).

> Build output goes to `~/.cache/reanhamkke/backend-target` (`.mvn/maven.config`) because this checkout's path
> contains `:`, which Java treats as a classpath separator. Delete that file if your path has no colon.

## Configuration (environment variables)
| Variable | Default | Notes |
|---|---|---|
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | local `reanhamkke`, `macbook`, empty | |
| `JWT_SECRET` | dev-only placeholder (logged as a warning) | ≥ 32 bytes, HS256. Access token 15 min (`JWT_ACCESS_TTL`), refresh 30 days (`JWT_REFRESH_TTL`) |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000` | comma-separated |
| `FRONTEND_BASE_URL` | `http://localhost:3000` | used for the (logged) dev password-reset link |
| `AI_SERVICE_URL`, `AI_INTERNAL_TOKEN` | `http://localhost:8000`, `change-me` | FastAPI tutor; unreachable → 503 `AI_UNAVAILABLE` |
| `AI_RATE_LIMIT_PER_MINUTE` | 10 | effective limit is the admin AI setting (`/admin/ai-settings`, initialised to 10) |
| `STORAGE_PROVIDER` | `local` | `local` (files under `STORAGE_LOCAL_DIR`, served at `/media/**`) or `s3` |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_PUBLIC_BASE_URL` | | `S3_ENDPOINT` for MinIO (path-style); `S3_PUBLIC_URL` is accepted as an alias of `S3_PUBLIC_BASE_URL`; the bucket is created if missing |
| `PUBLIC_BASE_URL` | `http://localhost:8080` | base for local media URLs |
| `SEED_ENABLED`, `SEED_KEEP_DEMO_FRESH` | `true`, `true` | |
| `APP_TIMEZONE` (`app.timezone`) | system zone | day boundaries for streaks, learning time and charts |

## Layout
`dev.reanhamkke.<module>`: `common` (errors, base entity, enums, paging), `auth` (JWT, refresh/reset tokens),
`user`, `language`, `curriculum` (visibility + prerequisite locking), `practice` (`AnswerScorer`, assessments,
recommendations), `progress` (dashboard/progress aggregation, XP, streak), `vocabulary` (`ReviewScheduler` /
`Sm2Scheduler`), `ai` (FastAPI client, rate limiter, conversations), `admin` (CRUD, readiness checklist,
dashboard), `media` (`StorageService`: local disk or S3), `seed`.

Known limits: rate limiting is in-memory (single instance; `RateLimiter` is the seam for a Redis implementation);
access tokens of a deactivated user remain valid until they expire (≤ 15 min) — refresh tokens are revoked at once.
