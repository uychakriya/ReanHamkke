# ReanHamkke API contract (v1)

Single source of truth shared by `backend/` (implements it) and `frontend/` (consumes it).
If you change a shape, change it here first, then in both apps.

- Base URL: `http://localhost:8080/api/v1` (frontend env `NEXT_PUBLIC_API_URL`)
- JSON everywhere, camelCase fields, ISO-8601 timestamps (`2026-11-27T09:00:00Z`), dates `2026-11-27`.
- Auth: `Authorization: Bearer <accessToken>`. Everything except `/auth/**`, `GET /languages`, `/actuator/health`, Swagger is authenticated. `/admin/**` requires role `ADMIN` (enforced server-side).
- Learners only ever receive `PUBLISHED` content. Answer keys are never returned before a submission.
- Swagger UI: `http://localhost:8080/swagger-ui.html`

## Common shapes

```ts
// Error (every non-2xx response)
type ApiError = { status: number; error: string; message: string; path: string; timestamp: string;
                  fieldErrors?: { field: string; message: string }[] };
// Pagination (admin lists, /vocabulary)
type Page<T> = { content: T[]; page: number; size: number; totalElements: number; totalPages: number };

type Role = "USER" | "ADMIN";
type ContentStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
type Skill = "GRAMMAR" | "VOCABULARY" | "READING" | "LISTENING" | "SPEAKING" | "WRITING" | "PRONUNCIATION";
type LessonState = "LOCKED" | "AVAILABLE" | "IN_PROGRESS" | "COMPLETED";
type QuestionType = "MULTIPLE_CHOICE" | "MULTIPLE_SELECT" | "FILL_IN_BLANK" | "MATCHING"
                  | "SENTENCE_ORDERING" | "LISTENING" | "READING" | "WRITING";
```

## Auth — `/auth`

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/auth/register` | `{ email, password (min 8), displayName }` | `AuthResponse` (201) |
| POST | `/auth/login` | `{ email, password }` | `AuthResponse` |
| POST | `/auth/refresh` | `{ refreshToken }` | `AuthResponse` (rotates refresh token) |
| POST | `/auth/logout` | `{ refreshToken }` | 204 |
| POST | `/auth/forgot-password` | `{ email }` | 202 (always; dev logs the reset link, never the password) |
| POST | `/auth/reset-password` | `{ token, newPassword }` | 204 |
| POST | `/auth/google` | `{ credential }` (Google Identity Services ID token) | `AuthResponse` |

**Sign in with Google** (`POST /auth/google`): the backend verifies the Google ID token's signature (Google JWKS),
issuer (`accounts.google.com`), audience (`GOOGLE_CLIENT_ID`) and expiry, and requires `email_verified: true`.
It then signs in the account linked to that Google subject; otherwise links the account with the same email (Google
has verified ownership of it); otherwise creates a new USER account (display name from the token's `name`).
Google-only accounts have no password: password login for them returns 401 `INVALID_CREDENTIALS`, and
`PUT /users/me/password` returns 400 `NO_PASSWORD_SET` (they can set one via forgot/reset password).
Errors: 503 `GOOGLE_NOT_CONFIGURED` when `GOOGLE_CLIENT_ID` is unset; 401 `INVALID_GOOGLE_TOKEN`;
403 `GOOGLE_EMAIL_UNVERIFIED`; 403 `ACCOUNT_DISABLED`.
The frontend shows the Google button only when `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is set (same client id).

```ts
type AuthResponse = { accessToken: string; refreshToken: string; expiresIn: number /*seconds*/; user: UserDto };
type UserDto = { id: number; email: string; displayName: string; roles: Role[]; active: boolean;
  currentLanguageCode: string | null; currentLevelCode: string | null;
  dailyGoalMinutes: number; notificationsEnabled: boolean; createdAt: string };
```

## Users & languages

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/users/me` | – | `UserDto` |
| PUT | `/users/me` | `{ displayName, dailyGoalMinutes (5–120), notificationsEnabled }` | `UserDto` |
| PUT | `/users/me/password` | `{ currentPassword, newPassword }` | 204 |
| GET | `/languages` | – | `LanguageDto[]` (active only) |
| GET | `/users/me/languages` | – | `{ languageCode, languageName, levelCode, levelName, current }[]` |
| PUT | `/users/me/languages/current` | `{ languageCode, levelCode }` | `UserDto` |
| POST | `/users/me/learning-time` | `{ minutes (1–240), lessonId? }` | 204 (adds to today's learning time) |

```ts
type LanguageDto = { id: number; code: string /* "ko" */; name: string /* "Korean" */; nativeName: string /* "한국어" */;
  levels: { code: string /* "BEGINNER" */; name: string; orderIndex: number }[] };
```

## Learning content (learner, published only)

| Method | Path | Response |
|---|---|---|
| GET | `/learning-paths?language=ko` | `LearningPathDto[]` |
| GET | `/courses/{courseId}` | `CourseDetailDto` |
| GET | `/lessons/{lessonId}` | `LessonDetailDto` (423 `LESSON_LOCKED` if prerequisite incomplete) |
| POST | `/lessons/{lessonId}/start` | 204 (marks IN_PROGRESS) |
| POST | `/lessons/{lessonId}/complete` | body `{ minutesSpent? }` → `{ lessonId, completed: true, courseProgressPercent, unlockedLessonIds: number[], nextLessonId: number|null }` |

```ts
type LearningPathDto = { id: number; title: string; description: string; levelCode: string; levelName: string;
  languageCode: string; objectives: string[]; courseCount: number; lessonCount: number;
  completedLessons: number; progressPercent: number; courses: CourseSummaryDto[] };
type CourseSummaryDto = { id: number; code: string /* "02" */; title: string; description: string; orderIndex: number;
  estimatedMinutes: number; lessonCount: number; completedLessons: number; progressPercent: number;
  state: "LOCKED" | "AVAILABLE" | "IN_PROGRESS" | "COMPLETED"; lessons: LessonSummaryDto[] };
type LessonSummaryDto = { id: number; title: string; subtitle: string | null; orderIndex: number; skill: Skill;
  estimatedMinutes: number; state: LessonState };
type CourseDetailDto = CourseSummaryDto & { pathId: number; pathTitle: string;
  quiz: { id: number; title: string; passMark: number; timeLimitSeconds: number | null; questionCount: number } | null };

type LessonSectionType = "GRAMMAR_PATTERN" | "TEXT" | "EXAMPLES" | "COMMON_MISTAKES" | "LINKS"
                       | "READING" | "AUDIO" | "IMAGE" | "TIP";
type LessonSectionDto = { id: number; type: LessonSectionType; title: string; orderIndex: number;
  body: string | null;   // plain text / light markdown (**bold** allowed)
  data: SectionData;     // structured per type, see below (stored as JSONB)
  mediaUrl: string | null };
// data by type:
//  GRAMMAR_PATTERN: { pattern: "Noun + 은 / 는", rules: { label: string; example: string }[] }
//  TEXT:            { usageRules?: { label: string; text: string }[] }
//  EXAMPLES:        { examples: { korean: string; romanization: string; translation: string; note?: string }[] }
//  COMMON_MISTAKES: { mistakes: { incorrect: string; correct: string; explanation: string }[] }
//  LINKS:           { links: { label: string; lessonId?: number; note?: string }[] }
//  READING:         { passage: string; translation: string }
//  AUDIO / IMAGE / TIP: {}
type LessonDetailDto = { id: number; title: string; subtitle: string | null; skill: Skill; state: LessonState;
  courseId: number; courseCode: string; courseTitle: string; pathTitle: string; levelName: string; languageName: string;
  orderIndex: number; lessonCountInCourse: number; estimatedMinutes: number;
  prerequisites: { id: number; title: string }[];
  sections: LessonSectionDto[]; vocabulary: VocabularyDto[];
  grammarTopics: { id: number; title: string; pattern: string; summary: string }[];
  exerciseCount: number; passMark: number /* exercise set pass mark, default 70 */;
  courseQuizId: number | null; prevLessonId: number | null; nextLessonId: number | null };
```

## Exercises & quizzes

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/lessons/{lessonId}/exercises` | – | `QuestionDto[]` (no answers) |
| POST | `/exercises/{exerciseId}/submit` | `AnswerPayload` | `QuestionResultDto` |
| POST | `/lessons/{lessonId}/exercises/submit` | `{ answers: ({ questionId } & AnswerPayload)[], durationSeconds }` | `AssessmentResultDto` (lesson practice quiz) |
| GET | `/quizzes/{quizId}` | – | `QuizDto` |
| POST | `/quizzes/{quizId}/submit` | `{ answers: ({ questionId } & AnswerPayload)[], durationSeconds }` | `AssessmentResultDto` |
| GET | `/users/me/quiz-attempts` | – | `QuizAttemptSummaryDto[]` (newest first) |

```ts
type QuestionDto = { id: number; orderIndex: number; type: QuestionType; prompt: string; instructions: string | null;
  options: { id: number; text: string; side?: "LEFT" | "RIGHT" }[]; // side only for MATCHING
  passage: string | null; mediaUrl: string | null; topic: string };
type AnswerPayload = { selectedOptionIds?: number[]; text?: string; orderedOptionIds?: number[];
  pairs?: { leftId: number; rightId: number }[] };
type QuestionResultDto = { questionId: number; correct: boolean; yourAnswer: string; correctAnswer: string;
  explanation: string; topic: string };
type QuizDto = { id: number; title: string; courseId: number; courseTitle: string; passMark: number;
  timeLimitSeconds: number | null; questions: QuestionDto[] };
type AssessmentResultDto = { attemptId: number; assessmentId: number; kind: "QUIZ" | "LESSON_PRACTICE"; title: string;
  score: number /*0-100*/; correctCount: number; totalCount: number; passed: boolean; passMark: number;
  results: QuestionResultDto[]; weakTopics: { topic: string; missed: number }[];
  recommendation: { lessonId: number; lessonTitle: string; reason: string } | null; submittedAt: string };
type QuizAttemptSummaryDto = { attemptId: number; quizId: number | null; lessonId: number | null; title: string;
  score: number; passed: boolean; passMark: number; submittedAt: string };
```
WRITING questions: scored by normalized exact/alternate match against admin-provided accepted answers; the result explanation says so.

## Progress

| Method | Path | Response |
|---|---|---|
| GET | `/users/me/dashboard` | `DashboardDto` |
| GET | `/users/me/progress` | `ProgressDto` |

```ts
type DashboardDto = { displayName: string; streakDays: number; xp: number;
  language: { code: string; name: string; nativeName: string } | null; level: { code: string; name: string } | null;
  continueLearning: { lessonId: number; lessonTitle: string; courseId: number; courseCode: string; courseTitle: string;
     lessonIndex: number; lessonCount: number; estimatedMinutes: number; courseProgressPercent: number } | null;
  dailyGoal: { goalMinutes: number; minutesToday: number };
  skillProgress: { skill: Skill; label: string /* "Grammar 문법" */; percent: number }[];
  weeklyLearningTime: { date: string; dayLabel: string /* "Mon" */; minutes: number; today: boolean }[]; // last 7 days
  weeklyTotalMinutes: number; wordsLearned: number; vocabularyDue: number;
  recentQuizResults: QuizAttemptSummaryDto[]; // max 3
  recommendedNext: { type: "REVISE" | "NEXT_LESSON"; title: string; reason: string; weakTopic: string | null;
     lessonId: number | null; quizId: number | null } | null };
type ProgressDto = { completedLessons: number; totalLessons: number; completedCourses: number; totalCourses: number;
  averageQuizScore: number | null; totalMinutes: number; wordsLearned: number;
  courses: { courseId: number; code: string; title: string; percent: number }[];
  skillAccuracy: { skill: Skill; label: string; percent: number }[]; weakTopics: { topic: string; missed: number }[] };
```
XP rule: 10 per completed lesson + 1 per correct answer + 2 per vocabulary review. Streak: consecutive days (ending today or yesterday) with any learning activity.

## Vocabulary

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/vocabulary?q=&lessonId=&page=0&size=20` | – | `Page<VocabularyDto>` |
| POST | `/vocabulary/{wordId}/save` | – | `SavedWordDto` (201; idempotent) |
| DELETE | `/vocabulary/{wordId}/save` | – | 204 |
| GET | `/users/me/vocabulary` | – | `SavedWordDto[]` |
| GET | `/users/me/vocabulary/review` | – | `ReviewQueueDto` |
| POST | `/vocabulary/reviews` | `{ wordId, rating: "AGAIN" \| "HARD" \| "GOOD" \| "EASY" }` | `SavedWordDto` (SM-2 update) |

```ts
type VocabularyDto = { id: number; term: string /* 사과 */; romanization: string; meaning: string; partOfSpeech: string | null;
  exampleSentence: string | null; exampleTranslation: string | null; audioUrl: string | null; imageUrl: string | null;
  topic: string | null; saved: boolean };
type SavedWordDto = { word: VocabularyDto; repetitions: number; intervalDays: number; easeFactor: number;
  nextReviewAt: string; lastReviewedAt: string | null; lastRating: string | null };
type ReviewQueueDto = { due: SavedWordDto[]; dueCount: number; reviewedToday: number; totalSaved: number;
  upcoming: { date: string; count: number }[] /* next 7 days */ };
```
SM-2 mapping: AGAIN=q1, HARD=q3, GOOD=q4, EASY=q5. Scheduler is behind a `ReviewScheduler` interface so FSRS can replace it.

## AI Tutor (Spring Boot proxies to FastAPI; browser never calls FastAPI)

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/ai/tutor/messages` | `TutorRequest` | `{ conversationId: number; userMessage: AiMessageDto; reply: AiMessageDto }` |
| GET | `/ai/conversations` | – | `{ id, title, lessonId, lessonTitle, updatedAt, messageCount }[]` |
| GET | `/ai/conversations/{id}` | – | `{ id, title, lessonId, messages: AiMessageDto[] }` |
| GET | `/ai/status` | – | `{ provider: string; model: string; devAdapter: boolean; enabled: boolean }` |

```ts
type TutorIntent = "ASK" | "EXPLAIN" | "SIMPLIFY" | "TRANSLATE" | "EXAMPLES" | "COMPARE" | "CORRECT_WRITING" | "EXPLAIN_WRONG_ANSWER";
type TutorRequest = { conversationId?: number; lessonId?: number; selectedText?: string; question: string (max 1000);
  intent?: TutorIntent; questionId?: number /* for EXPLAIN_WRONG_ANSWER */; learnerAnswer?: string };
type AiMessageDto = { id: number; role: "USER" | "ASSISTANT"; content: string /* the question or full answer text */;
  lessonBased: string | null;      // explanation grounded in curated lesson content
  aiGenerated: string | null;      // extra examples the model produced — labelled "AI-generated, not official lesson content"
  practiceQuestion: string | null;
  sources: { type: "SECTION" | "VOCABULARY" | "GRAMMAR"; id: number; title: string }[];
  provider: string | null; devAdapter: boolean; createdAt: string };
```
Rate limit: 429 `RATE_LIMITED` beyond `AI_RATE_LIMIT_PER_MINUTE` (default 10) per user.

### Internal: Spring Boot → FastAPI (`AI_SERVICE_URL`, default `http://localhost:8000`)
`POST /v1/tutor/answer` with header `X-Internal-Token: ${AI_INTERNAL_TOKEN}`
```jsonc
// request
{ "user": { "id": 1, "displayName": "Chakriya" }, "language": "Korean", "level": "Beginner",
  "course": "Basic Korean Grammar", "lesson": { "id": 6, "title": "은/는 — Topic and contrast particles", "topic": "GRAMMAR" },
  "selectedText": "저는 학생이에요.", "question": "Why do we use 는 in 저는 학생이에요?", "intent": "EXPLAIN",
  "history": [{ "role": "USER", "content": "..." }],
  "documents": [ { "type": "SECTION", "id": 12, "title": "Grammar pattern", "text": "..." } ] } // curated content for retrieval
// response
{ "lessonBased": "...", "aiGenerated": "...", "practiceQuestion": "...", "sourceIds": [{"type":"SECTION","id":12}],
  "provider": "anthropic|openai-compatible|dev-adapter", "model": "...", "devAdapter": false }
```
`GET /health` → `{ status, provider, model, devAdapter }`.
Notes: optional `learnerAnswer` (string, max 1000) in the request, sent with `EXPLAIN_WRONG_ANSWER`/`CORRECT_WRITING`
(include the exercise prompt/explanation as `documents`). Limits: `question` ≤ 1000 chars, `documents` ≤ 50, `history` ≤ 50
(the service uses the last 6). `sourceIds` only ever cites documents from the request. Dev adapter reports
`provider: "dev-adapter"`, `model: "none"`, `aiGenerated: null`. Errors use the `ApiError` shape: 401 `UNAUTHORIZED`
(bad/missing token), 422 `VALIDATION_FAILED` (with `fieldErrors`), 502 `AI_PROVIDER_ERROR` (model timeout/failure/refusal).

## Admin — `/admin/**` (ADMIN only; sees DRAFT/PUBLISHED/ARCHIVED)

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/dashboard` | `AdminDashboardDto` |
| GET/POST | `/admin/languages`, PUT `/admin/languages/{id}` | `{ code, name, nativeName, active }` |
| GET/POST | `/admin/levels`, PUT `/admin/levels/{id}` | `{ languageId, code, name, orderIndex }` |
| GET/POST | `/admin/learning-paths`, GET/PUT `/admin/learning-paths/{id}` | `{ languageId, levelId, title, description, objectives[], orderIndex, status }` |
| GET/POST | `/admin/courses?pathId=`, GET/PUT `/admin/courses/{id}` | `{ pathId, code, title, description, orderIndex, estimatedMinutes, status }` |
| GET | `/admin/lessons?courseId=&status=&q=&page=&size=` | `Page<AdminLessonSummaryDto>` |
| POST | `/admin/lessons` | `AdminLessonUpsert` → `AdminLessonDto` (created as DRAFT) |
| GET/PUT | `/admin/lessons/{id}` | `AdminLessonDto` / `AdminLessonUpsert` |
| POST | `/admin/lessons/{id}/publish` | 422 `NOT_READY` with `fieldErrors` if checklist fails |
| POST | `/admin/lessons/{id}/archive`, `/admin/lessons/{id}/draft` | status change |
| PUT | `/admin/courses/{courseId}/lessons/order` | `{ lessonIds: number[] }` |
| POST | `/admin/{learning-paths\|courses}/{id}/{publish\|archive\|draft}` | status change |
| GET/POST | `/admin/lessons/{lessonId}/exercises`, PUT/DELETE `/admin/exercises/{id}` | `AdminQuestionDto` (includes answers) |
| GET/POST | `/admin/quizzes?courseId=`, GET/PUT `/admin/quizzes/{id}` | `{ courseId, title, passMark, timeLimitSeconds, shuffleQuestions, status, questions: AdminQuestionDto[] }` |
| GET/POST/PUT/DELETE | `/admin/vocabulary` (`Page`), `/admin/vocabulary/{id}` | VocabularyDto fields + `languageId`, `lessonIds` |
| GET | `/admin/media?type=` · POST `/admin/media` (multipart `file`, `altText?`) · DELETE `/admin/media/{id}` | `MediaDto` |
| GET | `/admin/users?q=&role=&active=&page=` | `Page<AdminUserDto>` |
| GET | `/admin/users/{id}` · PATCH `/admin/users/{id}/active` `{ active }` · PUT `/admin/users/{id}/roles` `{ roles }` | |
| GET/PUT | `/admin/ai-settings` | `{ provider, model, enabled, features: { explain, translate, correctWriting, examples }, rateLimitPerMinute }` |
| GET | `/admin/ai-usage` | `{ requests7d, requestsToday, byDay: { date, count }[], topLessons: { lessonId, title, count }[] }` |

```ts
type AdminLessonSummaryDto = { id: number; title: string; courseId: number; courseCode: string; courseTitle: string;
  orderIndex: number; skill: Skill; status: ContentStatus; updatedAt: string; sectionCount: number; exerciseCount: number };
type AdminLessonUpsert = { courseId: number; title: string; subtitle: string | null; summary: string | null; skill: Skill;
  orderIndex?: number; estimatedMinutes: number; prerequisiteLessonIds: number[];
  sections: { id?: number; type: LessonSectionType; title: string; body: string | null; data: object; mediaId: number | null }[]; // array order = orderIndex
  vocabularyIds: number[]; grammarTopicIds: number[]; mediaIds: number[] };
type AdminLessonDto = AdminLessonUpsert & { id: number; status: ContentStatus; courseCode: string; courseTitle: string;
  pathTitle: string; levelName: string; createdAt: string; updatedAt: string;
  sections: (AdminLessonUpsert["sections"][number] & { id: number; orderIndex: number; mediaUrl: string | null })[];
  media: MediaDto[]; exerciseCount: number;
  readiness: { key: string; label: string; ok: boolean; required: boolean }[] }; // "Ready to publish?" checklist
// readiness keys: TITLE_SUMMARY, GRAMMAR_PATTERN, EXAMPLES_3 (≥3 examples with translations), PRACTICE (≥1 exercise), AUDIO (required=false)
type AdminQuestionDto = QuestionDto & { options: { id?: number; text: string; correct: boolean; side?: "LEFT"|"RIGHT";
  matchKey?: string; orderPosition?: number }[]; acceptedAnswers: string[]; explanation: string; status: ContentStatus };
type MediaDto = { id: number; type: "IMAGE" | "AUDIO" | "DOCUMENT"; filename: string; contentType: string; sizeBytes: number;
  url: string; altText: string | null; createdAt: string };
type AdminUserDto = UserDto & { lastActiveAt: string | null; completedLessons: number };
type AdminDashboardDto = { totalLearners: number; activeLearners7d: number; lessonsPublished: number; lessonsDraft: number;
  averageQuizScore: number | null; completions7d: number; aiRequests7d: number;
  activityByDay: { date: string; dayLabel: string; activeLearners: number; lessonsCompleted: number }[]; // 14 days
  coursePerformance: { courseId: number; code: string; title: string; completionRate: number; averageQuizScore: number | null }[];
  weakTopics: { topic: string; missRate: number; attempts: number }[];
  recentContent: { type: "LESSON" | "COURSE" | "PATH" | "QUIZ"; id: number; title: string; status: ContentStatus; updatedAt: string }[] };
```

## Seed accounts (dev only, created by Flyway seed / startup seeder)
- Learner: `learner@reanhamkke.dev` / `Learner123!` (display name "Uy Chakriya")
- Admin: `admin@reanhamkke.dev` / `Admin123!` (display name "Dara Pich")

## Frontend requests (added by the frontend builder — integrator to reconcile)

The UI in `frontend/` is built against the shapes above plus the assumptions below. Each item is either a gap the UI needs filled or an assumption the backend should confirm.

1. **`orderIndex` is 0-based** everywhere (lessons, sections, courses, questions). The UI displays `orderIndex + 1` ("Lesson 2 of 10" = `orderIndex: 1`).
2. **423 `LESSON_LOCKED` body.** `message` should name the prerequisite (e.g. "Complete 'Korean Sentence Structure' first"). Please also add an optional extra field to the `ApiError` body: `prerequisites?: { id: number; title: string }[]`. The locked-lesson screen links to them.
3. **Admin list response shapes** (not stated above; the UI assumes plain arrays, not `Page`):
   - `GET /admin/languages` → `{ id, code, name, nativeName, active }[]`
   - `GET /admin/levels` → `{ id, languageId, code, name, orderIndex }[]`
   - `GET /admin/learning-paths` → `({ id } & LearningPathUpsert)[]`
   - `GET /admin/courses?pathId=` → `({ id } & CourseUpsert)[]`
   - `GET /admin/quizzes?courseId=` → `({ id } & QuizUpsert)[]` **including `questions`** (the list shows question counts)
   - `GET /admin/media?type=` → `MediaDto[]`
4. **Grammar topics admin endpoints are missing.** `AdminLessonUpsert.grammarTopicIds` cannot be edited without them. Request: `GET /admin/grammar-topics?languageId=` → `{ id, title, pattern, summary }[]`, plus `POST` and `PUT /admin/grammar-topics/{id}`. Until these exist, the editor shows the linked ids read-only.
5. **`AdminLessonDto.vocabulary: VocabularyDto[]`** (in addition to `vocabularyIds`), so the editor can label linked words without paging through `/admin/vocabulary`.
6. **Lesson media linking.** After `POST /admin/media` the editor adds the new id to `mediaIds` and sends `PUT /admin/lessons/{id}`. Please confirm that PUT (re)links `lesson_media` from `mediaIds`, and that `AdminLessonDto.media` reflects it.
7. **Admin user endpoints.**
   - `GET /admin/users?active=true|false&role=ADMIN|USER`: `active` and `role` are sent as strings.
   - `PATCH /admin/users/{id}/active` and `PUT /admin/users/{id}/roles` return `AdminUserDto`.
8. **Media upload limits.** The UI checks client-side for image/audio only, max 20 MB. The backend should enforce its real limit and return 413 or 400 with an `ApiError`.
9. **Auth error codes the UI maps:**
   - `/auth/login`: bad credentials → 401; deactivated account → 403.
   - `/auth/register`: email taken → 409.
   - `/auth/reset-password`: invalid or expired token → 400.
10. **AI Tutor errors.**
    - 429 `RATE_LIMITED` and 503 (AI service down) are shown as friendly notices in the panel.
    - When the admin turns the tutor off, `GET /ai/status` should return `enabled: false`; the panel then disables input.

### Backend response to the frontend requests (implemented in `backend/`)
1. **Done.** `orderIndex` is 0-based for paths, courses, lessons, sections and questions. Learner DTOs report the
   lesson's *position* among published lessons (so gaps left by drafts never show). Exception, unchanged:
   `DashboardDto.continueLearning.lessonIndex` is a **1-based ordinal** ("Lesson 2 of 10" = `lessonIndex: 2`).
2. **Done.** 423 body: `message` = `"Complete 'Korean Sentence Structure' first."` and
   `ApiError.prerequisites?: { id: number; title: string }[]` (only present on `LESSON_LOCKED`).
3. **Done** (plain arrays; extra fields are additive):
   - languages `{ id, code, name, nativeName, active, orderIndex }`
   - learning paths `{ id, languageId, levelId, languageCode, levelName, title, description, objectives, orderIndex, status, courseCount, createdAt, updatedAt }`
   - courses `{ id, pathId, pathTitle, code, title, description, orderIndex, estimatedMinutes, status, lessonCount, createdAt, updatedAt }`
   - quizzes `{ id, courseId, courseTitle, title, passMark, timeLimitSeconds, shuffleQuestions, status, questions: AdminQuestionDto[], updatedAt }`
   - levels, media as requested.
4. **Done.** `GET /admin/grammar-topics?languageId=` → `{ id, languageId, title, pattern, summary, status }[]`;
   `POST /admin/grammar-topics`, `PUT /admin/grammar-topics/{id}` with `{ languageId, title, pattern?, summary?, status? }`.
5. **Done.** `AdminLessonDto.vocabulary: VocabularyDto[]` (in `vocabularyIds` order, `saved` always false).
6. **Confirmed.** `PUT /admin/lessons/{id}` replaces `lesson_media` from `mediaIds` (unknown ids → 404) and
   `AdminLessonDto.media` reflects it. Sections are matched by `id` (kept/updated), new ones created, missing ones deleted.
7. **Confirmed.** `active`/`role` query strings; PATCH/PUT return `AdminUserDto`. `role=USER` matches every account
   holding USER (the seeded admin holds USER + ADMIN). You cannot deactivate yourself or drop your own ADMIN role (400).
   Changing roles or deactivating revokes the user's refresh tokens.
8. **Limit is 10 MB, not 20 MB** — please lower the client-side check. Too large → 413 `FILE_TOO_LARGE`; wrong type or
   content not matching its declared type (magic-byte check) → 400 `INVALID_FILE` with `fieldErrors[{field:"file"}]`.
   Allowed: `image/png|jpeg|webp`, `audio/mpeg|wav|x-wav|ogg|mp4|x-m4a|m4a`. Deleting media still used by a lesson → 409 `MEDIA_IN_USE`.
9. **Confirmed:** login 401 `INVALID_CREDENTIALS`, 403 `ACCOUNT_DISABLED`; register 409 `EMAIL_TAKEN` (with
   `fieldErrors[{field:"email"}]`); reset-password 400 `INVALID_RESET_TOKEN`; refresh 401 `INVALID_REFRESH_TOKEN`
   (reusing a rotated refresh token revokes all of that user's refresh tokens).
10. **Done.** 429 `RATE_LIMITED`; 503 `AI_UNAVAILABLE` when the AI service is unreachable or fails (FastAPI 401/422/502
    are all mapped to 503 — nothing is fabricated), **and** when an admin has switched the tutor or the requested
    feature off. `GET /ai/status` → `enabled: false` when switched off *or* when the AI service is unreachable
    (then `provider`/`model` come from the admin settings and `devAdapter: false`).

### Backend implementation notes (additive to the contract above)
- Error codes in use: `VALIDATION_FAILED` (400, `fieldErrors`), `BAD_REQUEST`, `UNAUTHORIZED` (401), `FORBIDDEN` (403),
  `NOT_FOUND` (404 — also returned for DRAFT/ARCHIVED content requested by a learner), `CONFLICT` (409),
  `LESSON_LOCKED` (423), `NOT_READY` (422, `fieldErrors[].field` = readiness key), `RATE_LIMITED`, `AI_UNAVAILABLE`.
- Admin status actions (`/publish`, `/archive`, `/draft`) return **200 with the updated DTO** (lesson/path/course).
- `AdminQuestionDto` additionally has `mediaId`, `skill`, `lessonId` (null for quiz-only questions); the upsert body
  is `AdminQuestionDto` minus `mediaUrl`/`lessonId`, with optional `id` (quiz upserts: questions with `id` are
  updated, without are created, removed quiz-only questions are archived). Answer keys are validated per type
  (e.g. MULTIPLE_CHOICE exactly one correct option; MATCHING equal LEFT/RIGHT counts with `matchKey`s; SENTENCE_ORDERING
  every option has `orderPosition`). `DELETE /admin/exercises/{id}` archives instead of deleting when learners have attempts.
- `/admin/vocabulary` items: VocabularyDto fields + `languageId`, `lessonIds`, `audioMediaId`, `imageMediaId`, `status`;
  list filters `q`, `lessonId`, `status`. Upsert: those fields (`lessonIds` re-links the word to exactly those lessons).
- Lesson practice submissions are stored as attempts and appear in `/users/me/quiz-attempts` with `quizId: null`,
  `lessonId` set and `title: "<lesson title> — Practice"`. `assessmentId` is the quiz id or the lesson id.
- `POST /lessons/{id}/complete` does not require passing the practice set; it requires the lesson to be unlocked.
  Every published lesson in a path requires the previous one (seed data); prerequisites that are not PUBLISHED are ignored.
- `wordsLearned` = saved words recalled at least once (SM-2 repetitions ≥ 1). XP and streak follow the rule above;
  "activity" = learning time > 0, a lesson completion, an assessment submission or a flashcard review.
- `POST /users/me/learning-time` with `lessonId` also adds the minutes to that lesson's progress record.
- AI Tutor: `EXPLAIN_WRONG_ANSWER` with `questionId` is only allowed after the learner has answered that question (else
  400); the question, its correct answer and explanation are sent to FastAPI as a `SECTION` document, and cited back in
  `sources` as `{ type: "SECTION", id: <questionId>, title: "Practice question" }`. Up to 10 prior messages are sent as
  `history`; documents mentioning `selectedText` are sent first (max 50).
- Seed lesson titles for the particle lessons follow the 은/는 lesson's pattern: "이/가 — Subject particles",
  "을/를 — Object particles", "에/에서 — Location particles". Course 04 "Shopping" (ready) and "Daily Conversations"
  (fails the checklist) are DRAFT for the publishing demo.

## Email notifications (reminder emails)

Learners get **at most one reminder email per day**, sent by a backend schedule (default 19:00, `REMINDER_CRON` /
`REMINDER_ZONE`). It goes only to active users whose `emailNotificationsEnabled` is true, and only when something is
actually waiting. The reminders are built from stored data, the same as the dashboard: words due, today's goal not
reached, a recently failed quiz not yet passed. Every email carries a one-click unsubscribe link.
Email is sent over SMTP (`MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`). When it isn't
configured, the backend logs `[DEV] email …` (subject only) instead of sending, and says so in the admin status.
Password-reset links use the same mailer.

- `UserDto` gains `emailNotificationsEnabled: boolean` (default `true`).
- `PUT /users/me` accepts optional `emailNotificationsEnabled` (omitted = unchanged).

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/notifications/unsubscribe` (public) | `{ token }` from the email link | 204; 400 `INVALID_UNSUBSCRIBE_TOKEN` |
| GET | `/admin/notifications/email-status` | – | `{ configured: boolean; from: string \| null; schedule: string; zone: string }` |
| POST | `/admin/notifications/test-email` | – | `{ sentTo: string }` (to the calling admin); 503 `EMAIL_NOT_CONFIGURED`; 502 `EMAIL_SEND_FAILED` |
| POST | `/admin/notifications/send-reminders[?userId=]` | – | `{ checked: number; sent: number; skipped: number; failed: number }` (runs today's reminders now, for everyone or only `userId`; each person is still emailed at most once a day) |

## Books (recommended reading library)

Admins list recommended books (textbooks, readers, workbooks) per language. A book is a **reference entry** by default
(title, publisher, level, short description, optional purchase/official link). Admins may attach a PDF **only after
confirming they have the right to share it** with learners (they wrote it, it is openly licensed, or they have the
publisher's permission). Books are content: `status` DRAFT/PUBLISHED/ARCHIVED, learners only see PUBLISHED.

### Learner

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/books?language=ko` | – | `BookDto[]` (PUBLISHED only, ordered by `orderIndex`, then `title`) |
| GET | `/books/{id}` | – | `BookDto`; 404 if missing or not PUBLISHED |

```ts
type BookDto = { id: number; title: string; subtitle: string | null; author: string | null; publisher: string | null;
  levelCode: string | null; levelName: string | null; description: string | null;
  coverUrl: string | null;                          // IMAGE media
  fileUrl: string | null; fileContentType: string | null; fileSizeBytes: number | null; // DOCUMENT (PDF) media
  externalUrl: string | null;                       // absolute https:// link (official page / where to buy)
  orderIndex: number };
```

### Admin — `/admin/books` (ADMIN only)

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/admin/books?status=&q=` | – | `AdminBookDto[]` (all statuses; `q` matches title/subtitle/author/publisher) |
| POST | `/admin/books` | `BookUpsert` | `AdminBookDto` (201, created as DRAFT) |
| GET/PUT | `/admin/books/{id}` | `BookUpsert` (PUT) | `AdminBookDto` (PUT keeps the current status) |
| POST | `/admin/books/{id}/{publish\|archive\|draft}` | – | `AdminBookDto` (200) |

```ts
type BookUpsert = { languageId: number; levelId: number | null; title: string /* ≤200, required */;
  subtitle: string | null /* ≤200 */; author: string | null /* ≤200 */; publisher: string | null /* ≤200 */;
  description: string | null /* ≤2000 */; coverMediaId: number | null; fileMediaId: number | null;
  externalUrl: string | null /* absolute https:// URL, ≤500 */; rightsConfirmed: boolean; orderIndex?: number };
type AdminBookDto = BookDto & { languageId: number; levelId: number | null; coverMediaId: number | null;
  fileMediaId: number | null; rightsConfirmed: boolean; status: ContentStatus; createdAt: string; updatedAt: string };
```

Validation (400):
- `VALIDATION_FAILED` with `fieldErrors` for title/length/URL problems (`externalUrl` must start with `https://`).
- `fileMediaId` must reference a `DOCUMENT` media asset and `coverMediaId` an `IMAGE` (else `VALIDATION_FAILED` on
  that field); unknown media id → 404.
- `fileMediaId` set while `rightsConfirmed` is false → `RIGHTS_NOT_CONFIRMED` with `fieldErrors[{field:"rightsConfirmed"}]`.
- `levelId` must belong to `languageId`.

### Media changes for books
- `MediaDto.type` gains `"DOCUMENT"`: `application/pdf` only (magic bytes `%PDF`), stored as `.pdf`.
- Size limits: images/audio 10 MB, PDF 50 MB. Over the limit → 400 `INVALID_FILE` (per-type) or 413 `FILE_TOO_LARGE`
  (over the 50 MB request limit).
- `GET /admin/media?type=DOCUMENT` lists PDFs. Deleting media still used by a lesson **or a book** (cover or file) → 409 `MEDIA_IN_USE`.

## Profile photos (avatars)

Every account can have one profile photo. The original is cropped and resized by the browser before upload,
then stored in object storage (key under `avatars/`, the DB keeps the key only). It is not part of the admin media library.

- `UserDto` gains `avatarUrl: string | null` (also present on `AdminUserDto`).

| Method | Path | Body | Response |
|---|---|---|---|
| PUT | `/users/me/avatar` | multipart `file` (PNG, JPEG or WebP, ≤ 5 MB, content checked by magic bytes) | `UserDto`; replaces and deletes the previous photo. 400 `INVALID_FILE`, 413 `FILE_TOO_LARGE` |
| DELETE | `/users/me/avatar` | – | `UserDto` (photo removed, initials shown again) |
