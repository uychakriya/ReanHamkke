# ReanHamkke

ReanHamkke is a structured Korean-learning platform. Teachers (admins) write every lesson. An AI Tutor helps learners understand that content but never invents curriculum.

> **Structured education first, AI-powered assistance second.**
> Korean ships first. The schema doesn't depend on the language, so Japanese, English, Chinese, French and Spanish can be added as data, with no new tables.

The seeded *Korean Beginner* curriculum is a demonstration set. It is not an academically validated course, and admins can extend and improve it.

---

## Features

### Learner Portal
- Register, log in and out, and reset a forgotten password. Edit your profile, pick a learning language and set a daily goal.
- **Dashboard:** continue learning, daily-goal ring, skill progress, weekly learning-time chart, recent quiz results, recommended next lesson and vocabulary-review reminder. Every number comes from the backend.
- **Learning paths:** Beginner, Intermediate and Advanced paths, each with courses and lessons. A lesson stays locked until its prerequisite is complete.
- **Lessons:** grammar patterns, explanations, selectable examples, common mistakes, reading passages, audio and vocabulary.
- **AI Tutor:** a side panel that knows the current lesson and the word or sentence you selected. It separates the *lesson-based explanation* from any *AI-generated example*.
- **Practice and quizzes:** multiple choice, multiple select, fill in the blank, matching, sentence ordering, listening, reading and writing. Scoring happens on the server, and results come back with explanations, weak topics and a revision recommendation.
- **Vocabulary review:** flashcards on an SM-2 spaced-repetition schedule. The scheduler can be swapped for FSRS later.

### Admin Portal
- A dashboard and reports covering activity, course completion, quiz performance and weak topics.
- Manage languages, levels, learning paths, courses and lessons with a DRAFT, PUBLISHED or ARCHIVED workflow.
- **Lesson editor:** ordered sections with structured editors, prerequisites, vocabulary and grammar references, media, and a "Ready to publish?" checklist.
- An exercise and quiz builder (question types, options, answer keys, explanations, time limit, pass mark).
- A media library. Files go to object storage, and the database keeps only references.
- User management: search, activate or deactivate, and change roles.
- AI configuration: provider, model, feature switches, rate limits and usage statistics.

---

## Architecture

```
Browser ──► Next.js (frontend, :3000)
              │  REST /api/v1  (JWT)
              ▼
        Spring Boot (backend, :8080) ──► PostgreSQL (Flyway)
              │                       ├─► Redis (planned; rate limiting is in-memory today)
              │                       └─► S3 / MinIO (media)
              │  internal token
              ▼
        FastAPI AI service (:8000) ──► LLM (Anthropic or vLLM / OpenAI-compatible) or dev adapter
```

- The browser talks **only** to Spring Boot. The AI service is never exposed to it.
- Admin permissions are enforced in the backend, not just hidden in the UI.
- Learners only ever receive **published** content. Quiz answer keys never reach the browser before a submission.
- **AI Tutor flow:** Spring Boot sends the curated lesson content as context. FastAPI retrieves the relevant parts, generates an answer and labels what the AI produced. If no LLM is configured, a clearly labelled **development adapter** answers from lesson content only and does not claim to be AI.

| Layer | Technology |
|---|---|
| Frontend | Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Radix UI, React Hook Form, Zod, TanStack Query, Recharts, Lucide |
| Backend | Java 21, Spring Boot 3.3, Spring Security + JWT, Spring Data JPA, Bean Validation, Flyway, springdoc OpenAPI, Maven |
| AI service | Python, FastAPI, Pydantic, Anthropic SDK / OpenAI-compatible (vLLM) client |
| Data | PostgreSQL 17, Redis (optional), S3-compatible storage (MinIO) |
| DevOps | Docker, Docker Compose, environment variables, automated tests |

---

## Project structure

```
ReanHamkke/
├── frontend/          Next.js app — (marketing), (auth), (learner), (admin) route groups
├── backend/           Spring Boot modular monolith — auth, user, language, curriculum,
│                      practice, progress, vocabulary, ai, admin, media, common
├── ai-service/        FastAPI AI Tutor — retrieval, providers, dev adapter
├── docs/
│   ├── api-contract.md    REST contract shared by frontend and backend
│   └── project-spec.md    feature spec and project flow
├── docker-compose.yml
├── .env.example
├── CLAUDE.md          guidance for AI coding assistants working in this repo
└── README.md
```

---

## Getting started

### Prerequisites
- Java 21 (Maven is bundled through `./mvnw`)
- Node.js 20+ and pnpm
- Python 3.11+
- PostgreSQL 17 running locally, **or** Docker

### Option A: run locally (no Docker)

```bash
# 1. Database
createdb reanhamkke

# 2. Backend  →  http://localhost:8080   (Swagger: /swagger-ui.html)
cd backend
./mvnw spring-boot:run
# Flyway creates the schema and seeds the demo curriculum and accounts on first start.

# 3. AI service  →  http://localhost:8000
cd ai-service
python3 -m venv .venv
# If the project path contains ":" (e.g. "Personal Web:App"), venv creation fails — create it elsewhere and link it:
#   python3 -m venv ~/.venvs/reanhamkke-ai-service && ln -s ~/.venvs/reanhamkke-ai-service .venv
.venv/bin/pip install -r requirements.txt
AI_INTERNAL_TOKEN=change-me .venv/bin/uvicorn app.main:app --reload --port 8000   # must match the backend's AI_INTERNAL_TOKEN

# 4. Frontend  →  http://localhost:3000
cd frontend
cp .env.example .env.local
pnpm install
pnpm dev          # also works from the repo root
```

> **If the project path contains a colon** (e.g. `Personal Web:App`):
> - **Python:** it can't create a virtual environment there. See the note in step 3.
> - **Java:** treats `:` as a classpath separator, so `backend/.mvn/maven.config` builds to `~/.cache/reanhamkke/backend-target` instead of `backend/target`.
> - **pnpm:** can't run tools by bare name, so the frontend scripts call `node node_modules/...` directly.
>
> All of this is already set up and works as-is.

Without an LLM key, the AI service runs the **dev adapter**. To use a real model, set `AI_PROVIDER=anthropic` with `ANTHROPIC_API_KEY`, or `AI_PROVIDER=openai-compatible` with `AI_BASE_URL`, `AI_API_KEY` and `AI_MODEL` for a vLLM endpoint.

### Option B: Docker Compose

```bash
cp .env.example .env      # then replace every "change-me" value
docker compose up --build
```

This starts PostgreSQL (host port 5433), Redis, MinIO (console on :9001), the AI service, the backend and the frontend.

### Demo accounts (development only)

| Role | Email | Password |
|---|---|---|
| Learner | `learner@reanhamkke.dev` | `Learner123!` |
| Admin | `admin@reanhamkke.dev` | `Admin123!` |

---

## Configuration

All configuration comes from environment variables. See [`.env.example`](.env.example) for the full list. The main ones:

| Variable | Used by | Purpose |
|---|---|---|
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | backend | PostgreSQL connection |
| `JWT_SECRET` | backend | Signing key for access tokens (≥ 64 random chars) |
| `CORS_ALLOWED_ORIGINS` | backend | Allowed frontend origins |
| `AI_SERVICE_URL`, `AI_INTERNAL_TOKEN` | backend, ai-service | Internal call to the AI service |
| `AI_RATE_LIMIT_PER_MINUTE` | backend | AI Tutor requests per user per minute |
| `AI_PROVIDER`, `AI_MODEL`, `ANTHROPIC_API_KEY`, `AI_BASE_URL`, `AI_API_KEY` | ai-service | LLM provider selection |
| `STORAGE_PROVIDER`, `S3_*` | backend | Local disk (default) or S3 / MinIO media storage |
| `NEXT_PUBLIC_API_URL` | frontend | Backend API base URL |
| `GOOGLE_CLIENT_ID`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | backend, frontend | Sign in with Google (same client id in both; empty = button hidden) |

Never commit a real `.env`.

### Sign in with Google (optional)

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), open **Credentials**. Choose **Create credentials → OAuth client ID** with type **Web application**. You'll be asked to set up the OAuth consent screen first if you haven't.
2. Under **Authorized JavaScript origins**, add `http://localhost:3000` (plus your real domain later). No redirect URI is needed, because the button uses Google's popup.
3. Copy the client ID, which ends in `.apps.googleusercontent.com`, and set it in both places:
   - **Backend:** a line `GOOGLE_CLIENT_ID=<id>` in `backend/.env.local` (read automatically at startup, git-ignored), or the same as an environment variable.
   - **Frontend:** `NEXT_PUBLIC_GOOGLE_CLIENT_ID=<id>` in `frontend/.env.local`, then restart `pnpm dev`.

The backend checks the Google token's signature, issuer, audience and expiry, and only accepts Google-verified email addresses. How the account is chosen:
- **First Google sign-in:** creates a learner account.
- **Email already registered:** the Google account is linked to it.
- **Google-only accounts:** they have no password, and can set one with "Forgot password".

---

### Email notifications (optional)

Learners get **at most one reminder email a day**, at 19:00 by default. An email is only sent when something is waiting: words due for review, today's goal not reached, or a failed quiz to retry. Every email has an unsubscribe link, and learners can switch reminders off under **Profile and settings → Email reminders**. Password-reset emails use the same mail settings.

Setting it up with Gmail:
1. Turn on 2-Step Verification: https://myaccount.google.com/signinoptions/twosv
2. Create an App Password named `ReanHamkke` and copy the 16 letters: https://myaccount.google.com/apppasswords
3. In `backend/.env.local`, set `MAIL_USERNAME` and `MAIL_FROM` to your Gmail address, and `MAIL_PASSWORD` to the App Password with no spaces. `MAIL_HOST=smtp.gmail.com` and `MAIL_PORT=587` are already filled in.
4. Restart the backend. As an admin, open **Admin → Email notifications**, then click **Send me a test email**.

If no mail settings are given, nothing is sent: the backend logs `[DEV] Email not sent` instead. Gmail allows about 500 emails a day, which is fine for testing. For real traffic, use a transactional provider such as Brevo, Resend or SendGrid by changing the same `MAIL_*` values to their SMTP details.

## API

- Base URL: `http://localhost:8080/api/v1`
- Interactive docs: `http://localhost:8080/swagger-ui.html`
- Full contract: [`docs/api-contract.md`](docs/api-contract.md)

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password` |
| Users | `GET/PUT /users/me`, `PUT /users/me/password`, `GET /users/me/languages` |
| Learning | `GET /learning-paths`, `/courses/{id}`, `/lessons/{id}`; `POST /lessons/{id}/complete` |
| Practice | `GET /lessons/{id}/exercises`, `POST /exercises/{id}/submit`, `GET /quizzes/{id}`, `POST /quizzes/{id}/submit`, `GET /users/me/quiz-attempts` |
| Progress | `GET /users/me/dashboard`, `GET /users/me/progress` |
| Vocabulary | `GET /vocabulary`, `POST /vocabulary/{id}/save`, `GET /users/me/vocabulary`, `POST /vocabulary/reviews` |
| AI Tutor | `POST /ai/tutor/messages`, `GET /ai/conversations`, `GET /ai/conversations/{id}` |
| Admin | `/admin/languages`, `/admin/learning-paths`, `/admin/courses`, `/admin/lessons`, `/admin/exercises`, `/admin/quizzes`, `/admin/media`, `/admin/users`, `/admin/ai-settings` |

---

## Testing

```bash
cd backend    && ./mvnw verify                          # unit + integration tests
cd ai-service && .venv/bin/pytest -q                    # AI service tests
cd frontend   && pnpm lint && pnpm typecheck && pnpm build
```

---

## Security

- Passwords are hashed with BCrypt. Short-lived JWT access tokens are paired with rotating refresh tokens that are stored hashed.
- Role-based access control is enforced on the server, and user-owned records are authorized per user.
- Requests are validated and file uploads are checked for type and size. CORS is restricted.
- AI endpoints are rate limited.
- One global exception handler shapes every error. Logs never contain passwords or secrets.
- Speaking practice does not claim pronunciation scoring unless a reliable evaluation service is configured.

---

## Known limitations

- Rate limiting is in-memory per backend instance. `REDIS_HOST` is not used yet.
- There is no email delivery. Password-reset links are written to the backend log in development.
- Access tokens are kept in `localStorage`. Moving them to httpOnly cookies is a planned hardening step. A deactivated user's access token stays valid for up to 15 minutes, but their refresh tokens are revoked immediately.
- The S3/MinIO storage path and the Docker images haven't been run yet. Local runs use the local-disk storage adapter.
- Speaking practice is not built. The `speaking_attempts` table exists, but there is no endpoint for it yet.
- Media uploads are limited to 10 MB: PNG, JPEG or WebP images, and MP3, WAV, OGG or M4A audio.

## Design

The UI follows the ReanHamkke Figma file (page **Design**): landing page, learner dashboard, learning paths, grammar lesson with the AI Tutor panel, practice quiz, vocabulary review, admin dashboard, and the lesson editor with publishing.

## Seed curriculum (Korean Beginner, demonstration)

| Course | Lessons |
|---|---|
| 01 Korean Foundations | Introduction to Hangul, Korean Pronunciation, Basic Greetings, Basic Sentence Structure |
| 02 Basic Korean Grammar | Korean Sentence Structure, 은/는, 이/가, 을/를, 에/에서, Basic Verb Conjugation, Present / Past / Future Tense, Negative Sentences |
| 03 Essential Vocabulary | Greetings, Family, Numbers, Food, Places, Daily Activities |
| 04 Everyday Korean | Introducing Yourself, Ordering Food, Asking for Directions, Shopping, Daily Conversations |
