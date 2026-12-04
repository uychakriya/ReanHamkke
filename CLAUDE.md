# CLAUDE.md — ReanHamkke

ReanHamkke (working name in the spec: LinguaMate) is a structured Korean-learning platform. **Admins write every lesson; the AI Tutor only helps learners understand existing content.** Korean ships first, but the schema is language-independent: adding a language adds data, not tables.

Principle: *structured education first, AI-powered assistance second.* The AI never generates official lessons, courses or curriculum.

## Sources of truth
- Feature spec: Google Doc "LinguaMate — Project Details and Flow" (roles, flows, tables, endpoints, build phases).
- UI: Figma file `nokZgCg8ocvs118m7N928K` (page "Design"). Screens and node ids:
  | Screen | Node | Route |
  |---|---|---|
  | Landing page | `2195:11772` | `/` |
  | Learner – Dashboard | `2195:3320` | `/dashboard` |
  | Learner – Learning paths | `2195:3520` | `/learning-paths` |
  | Learner – Grammar lesson + AI Tutor | `2195:3704` | `/lessons/[lessonId]` |
  | Learner – Practice quiz | `2195:11682` | `/lessons/[lessonId]/practice`, `/quizzes/[quizId]` |
  | Learner – Vocabulary review | `2195:4012` | `/vocabulary` |
  | Admin – Dashboard | `2195:4131` | `/admin` |
  | Admin – Lesson editor and publishing | `2195:4305` | `/admin/lessons/[lessonId]` |
  Screens not in Figma (login, register, profile, admin lists) reuse the same tokens and components.
- API contract: [`docs/api-contract.md`](docs/api-contract.md). **Change the contract first, then backend and frontend.**

## Repository layout
```
frontend/     Next.js (App Router) + TypeScript + Tailwind + shadcn/ui + TanStack Query + RHF/Zod + Recharts + Lucide
  app/(marketing)/   landing page
  app/(auth)/        login, register, forgot/reset password
  app/(learner)/     learner portal layout + pages
  app/(admin)/admin/ admin portal layout + pages
backend/      Spring Boot 3.3 (Java 21) modular monolith, Maven wrapper, Flyway, JPA, Security + JWT
  src/main/java/dev/reanhamkke/<module>/   auth, user, language, curriculum, practice, progress, vocabulary, ai, admin, media, common
ai-service/   FastAPI AI Tutor (retrieve curated lesson content → generate → label)
docs/         api-contract.md, architecture notes, ERD
docker-compose.yml   postgres, redis, minio, backend, ai-service, frontend
```

## Architecture rules (do not break)
1. The browser talks **only** to Spring Boot (`/api/v1`). It never calls FastAPI directly.
2. Admin permissions are enforced in the backend (`/admin/**` → `ROLE_ADMIN`, plus method security), not just hidden in the UI.
3. Learners only receive `PUBLISHED` content; user-owned records are always filtered by the authenticated user id.
4. The backend scores every exercise/quiz. Answer keys are never sent to the browser before a submission.
5. Dashboard numbers come from stored data (learning_progress, attempts, learning_time, vocabulary_reviews) — no hardcoded stats in the UI.
6. AI answers separate `lessonBased` (grounded in curated content) from `aiGenerated` (labelled "AI-generated, not official lesson content").
7. If no LLM is configured, the AI service uses the **dev adapter**, which says so in its replies and in `devAdapter: true`. Never pretend a service is connected. Same for speech/pronunciation: no fake scoring.
8. Media lives in object storage (S3/MinIO, or a local-disk adapter in dev); the DB stores references only.
9. Every content table has `status` (DRAFT/PUBLISHED/ARCHIVED), `created_at`/`updated_at`, and `order_index` where ordered.
10. Schema changes go through new Flyway migrations (`V<n>__desc.sql`). Never edit an applied migration.
11. Config via environment variables; `.env.example` holds placeholders only. No secrets in code or logs.
12. A feature is not "done" if it is a placeholder or mock.

## Running locally (no Docker needed)
PostgreSQL 17 runs via Homebrew on `localhost:5432` (database `reanhamkke`).
```bash
# backend  (http://localhost:8080, Swagger at /swagger-ui.html)
cd backend && ./mvnw spring-boot:run
# ai-service  (http://localhost:8000)
# Python can't create a venv in a path containing ":" ("Personal Web:App"), so the venv lives
# outside the repo and ai-service/.venv is a symlink to it (already set up on this machine):
#   python3 -m venv ~/.venvs/reanhamkke-ai-service && ln -s ~/.venvs/reanhamkke-ai-service ai-service/.venv
cd ai-service && .venv/bin/pip install -r requirements.txt && AI_INTERNAL_TOKEN=change-me .venv/bin/uvicorn app.main:app --reload --port 8000
# frontend  (http://localhost:3000)
cd frontend && pnpm install && pnpm dev
```
With Docker: `cp .env.example .env && docker compose up --build`.

**Colon in the path:** the repo lives under `Personal Web:App`. Because of the `:`, pnpm can't resolve tool binaries by bare name and Python can't create a venv here. So the frontend `package.json` scripts call tools by path (`node node_modules/next/dist/bin/next dev`), and `ai-service/.venv` is a symlink to `~/.venvs/reanhamkke-ai-service`. Keep that pattern when adding scripts. If the repo moves to a path without `:`, both can go back to the normal form.

Seed logins: learner `learner@reanhamkke.dev` / `Learner123!`, admin `admin@reanhamkke.dev` / `Admin123!`.

## Checks before calling work done
- Backend: `cd backend && ./mvnw -q verify` (unit + slice tests; integration tests use the local DB or Testcontainers).
- AI service: `cd ai-service && .venv/bin/pytest -q`.
- Frontend: `cd frontend && pnpm lint && pnpm typecheck && pnpm build`.
- After a change that touches a flow, run the app and click through it.

## Conventions
- Backend: package-by-feature; controllers thin, services transactional, DTOs as Java records, MapStruct-free manual mapping, Bean Validation on request records, one `GlobalExceptionHandler` producing `ApiError`.
- Frontend: server state via TanStack Query hooks in `lib/api/*`; forms with React Hook Form + Zod; UI primitives in `components/ui` (shadcn), app components in `components/<area>`; design tokens in `app/globals.css` + `tailwind.config` — no raw hex values in components.
- Korean text is first-class: use `lang="ko"` on Korean spans; the font stack must render Hangul.
- Keep the seed curriculum labelled as a demonstration set, not an academically validated course.
