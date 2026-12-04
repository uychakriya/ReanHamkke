# ReanHamkke frontend

Next.js (App Router) + TypeScript (strict), Tailwind CSS v4, shadcn/ui (Radix), TanStack Query,
React Hook Form + Zod, Recharts and Lucide icons. It talks **only** to the Spring Boot API described in
[`../docs/api-contract.md`](../docs/api-contract.md).

## Run

```bash
cp .env.example .env.local      # NEXT_PUBLIC_API_URL, default http://localhost:8080/api/v1
pnpm install
pnpm dev                        # http://localhost:3000
```

Checks: `pnpm lint`, `pnpm typecheck` (`tsc --noEmit`), `pnpm build`.

From the repo root, `pnpm dev` (and `build`, `start`, `lint`, `typecheck`) also work. The root `package.json` forwards them to `frontend/`.

The package scripts call each tool through `node node_modules/...` rather than the `.bin` shims. The
project path contains a colon (`Personal Web:App`), and pnpm refuses to put such a directory on `PATH`.

Docker: `docker build --build-arg NEXT_PUBLIC_API_URL=http://localhost:8080/api/v1 -t reanhamkke-frontend .`
(multi-stage, `output: "standalone"`, runs `node server.js` on port 3000). `NEXT_PUBLIC_API_URL` is inlined
at build time.

## Layout

| Path | What |
|---|---|
| `app/(marketing)` | Landing page `/` (Figma "Landing page") |
| `app/(auth)` | `/login`, `/register`, `/forgot-password`, `/reset-password` |
| `app/(learner)` | Sidebar layout, auth guard, AI Tutor. `/dashboard`, `/learning-paths`, `/courses/[courseId]`, `/lessons/[lessonId]`, `/lessons/[lessonId]/practice`, `/quizzes`, `/quizzes/[quizId]`, `/vocabulary`, `/grammar`, `/reading`, `/profile` |
| `app/(admin)/admin` | Admin sidebar layout plus an ADMIN role guard. Dashboard, users, languages and levels, learning paths, courses, lessons (list, new, editor), quizzes (list and editor), vocabulary, media, AI configuration, reports |
| `lib/api/types.ts` | Contract types, kept in sync with `docs/api-contract.md` |
| `lib/api/client.ts` | `fetch` wrapper: base URL, bearer token, single-flight refresh on 401 via `/auth/refresh`, typed `ApiError` |
| `lib/api/*.ts` | TanStack Query hooks, one file per area |
| `components/ui` | shadcn/ui primitives, restyled with the brand tokens |
| `components/<area>` | App components: `shell`, `tutor`, `learner`, `practice`, `admin`, `marketing`, `auth`, `common`, `brand` |
| `app/globals.css` | Design tokens from Figma, as CSS variables mapped into the Tailwind theme (`text-ink`, `bg-brand-soft`, `bg-pale`, …). Components use no raw hex values |
| `public/brand` | Figma assets: `logo.svg` (ReanHamkke mark) and `ai-tutor-cat.svg` (AI Tutor mascot) |

## Notes

- **Auth tokens** are stored in `localStorage` (`rh.accessToken`, `rh.refreshToken`). Moving the refresh
  token to an httpOnly, SameSite cookie set by the backend is a planned hardening step.
- **Route guards are UI only.** Learner pages need a login, and `/admin/**` needs the `ADMIN` role. The
  backend enforces the same rules on every request.
- **Every number comes from the API.** Each data view has loading, empty and error states, and nothing is
  hardcoded. The landing page's illustrations (sample learner, tutor demo) are labelled as examples.
- **AI Tutor.** The floating button opens a side panel on the same page. The current lesson, plus any
  selected text or example sentence, is sent as context. Replies show the lesson-based explanation
  separately from the block labelled "AI-generated example, not official lesson content". When
  `devAdapter` is true the panel says so. 429 and 503 errors are shown as messages in the panel. The
  `conversationId` is kept per lesson in `localStorage`.
- **Fonts.** The UI uses Inter (Latin) and Noto Sans KR (Hangul) through `next/font/google`. Korean
  text is marked `lang="ko"`.
