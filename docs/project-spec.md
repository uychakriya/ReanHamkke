LinguaMate — Project Details and Flow
Nov 30, 2026 · @Group 6
Overview
LinguaMate is a structured Korean-learning platform in which admins write every lesson and AI only helps learners understand it. Korean ships first; the design leaves room for Japanese, English, Chinese , French and Spanish.
The product principle is structured education first, AI-powered assistance second.
* Courses, lessons, grammar, vocabulary, reading passages, listening material, exercises and quizzes are all prepared and managed in the Admin Portal.
* The AI Tutor explains, translates, corrects writing and answers questions about existing content. It never generates official lessons or courses and never invents curriculum.
* The seeded Korean Beginner curriculum is a demonstration set, not an academically validated course. Admins can extend and improve it.
* Two portals, a Learner Portal and an Admin Portal, share one Next.js application at first, with separate route groups and layouts.
Roles: what users and admins can do
There are two roles, USER and ADMIN. Admin permissions are enforced in the backend, not only by hiding buttons in the interface.
Area
	Learner (USER)
	Admin (ADMIN)
	Account
	Register, log in and out, reset a forgotten password, edit profile, change password, pick learning language, set daily goal and notifications
	Manage all accounts: list, search, filter, view details, activate or deactivate, manage roles
	Content
	Read only published, unlocked lessons
	Create, edit, reorder, publish and archive languages, levels, learning paths, courses and lessons
	Learning
	Study grammar, vocabulary, listening, speaking, reading, writing and pronunciation; mark lessons complete
	Add lesson sections, examples, vocabulary and grammar references, images and audio; set prerequisites
	Practice
	Do exercises and quizzes, see scores and explanations, retry
	Build exercises (question types, options, answers, explanations) and course quizzes (time limit, pass mark, question order)
	Vocabulary
	Save words, build a personal collection, review flashcards on a spaced-repetition schedule
	Manage the vocabulary and media library
	Progress
	Dashboard, charts, weak topics, recommended next lesson
	Dashboard and reports: activity, course completion, quiz performance, weak topics
	AI Tutor
	Ask about the current lesson, word or sentence; get explanations, translations, examples and writing corrections
	Configure provider and model, feature switches and rate limits; review usage statistics
	Limits
	Sees only their own records and published content
	Can open DRAFT and ARCHIVED content; every action is checked on the server
	Technology stack
The main backend is a Spring Boot modular monolith; the AI service is a separate FastAPI application. Use compatible, stable dependency versions and never invent package versions.
Layer
	Technology
	Responsibility
	Frontend
	Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Radix UI, React Hook Form, Zod, TanStack Query, Recharts, Lucide icons
	Learner Portal and Admin Portal; talks only to the Spring Boot API
	Main backend
	Java, Spring Boot, Spring Security, Spring Data JPA, Bean Validation, JWT, Maven
	Authentication, authorization, users, languages, curriculum, courses, lessons, exercises, quizzes, progress, administration
	AI service
	Python, FastAPI, Pydantic, LLM API or configurable vLLM endpoint, optional LangGraph, RAG
	AI Tutor requests, contextual explanations, writing assistance, retrieval of curated lesson content
	Database
	PostgreSQL, optional pgvector, Flyway migrations
	System of record for content, users, attempts and progress; vector retrieval for the AI service
	Cache
	Redis
	Caching and optional rate limiting
	Storage
	S3-compatible object storage
	Audio and images; the database keeps only references
	DevOps
	Docker, Docker Compose, environment variables, OpenAPI / Swagger, automated tests
	Local development, API documentation and quality checks
	System architecture
The browser reaches data only through Spring Boot, and AI runs as a separate service behind it.
[embed: node/234e501e-793c]
Spring Boot handles authentication, authorization, users, languages, curriculum, courses, lessons, exercises, quizzes, progress and administration. FastAPI handles AI Tutor requests, contextual explanations and writing assistance, and retrieves curated lesson content before it generates an answer.
Content model
Content runs from Language down to Lesson, and each lesson holds everything a learner studies.
[embed: node/2c434f37-e1b5]
Every content item is DRAFT, PUBLISHED or ARCHIVED, and learners only see PUBLISHED content. The schema is language-independent, so adding a language adds data rather than tables. Uploaded media lives in object storage; the database keeps only references to it.
Learner flow
A learner moves from sign-up to a daily loop of lesson, practice and review, and every number they see comes from the backend.
1. Sign up or log in. Passwords are hashed; the API issues a JWT access token and a refresh token. The learner picks a learning language and a daily goal.
2. Land on the dashboard. It shows the welcome message, current language and level, continue learning, daily goal, course and skill progress, the recommended next lesson, recent quiz results and the vocabulary review reminder.
3. Choose a path and a course. Beginner, Intermediate and Advanced paths each hold courses. A lesson stays locked until its prerequisite lesson is complete.
4. Study a lesson. Sections, examples, vocabulary, audio and reading passages are read from lessons stored in PostgreSQL.
5. Ask the AI Tutor when stuck. The floating button opens a side panel on the same page, with the current lesson and any selected word or sentence sent as context.
6. Practise. The learner submits an exercise; the backend scores it and returns correct and incorrect answers with explanations.
7. Complete the lesson. The API records completion, updates progress and unlocks the next lesson.
8. Take the course quiz. Below the pass mark, the learner gets weak topics and a revision recommendation, and can retry.
9. Review vocabulary. Saved words come back on a spaced-repetition schedule (SM-2 first, replaceable with FSRS later); the learner rates how well they remembered each one.
10. Check progress. Charts and summaries show completed lessons, quiz scores, learning time and skill accuracy from stored data.
Admin content publishing flow
An admin builds content as a draft and publishes it only when it is complete.
[embed: node/b8fbd239-7e9c]
The usual order of work in the Admin Portal:
1. Create or update the language and learning levels (Beginner, Intermediate, Advanced; more can be added later).
2. Create a learning path: assign language and level, write the description and learning objectives.
3. Create courses: assign the path, set order and estimated duration.
4. Create lessons: add sections, explanations, examples, vocabulary and grammar references, images and audio, and set prerequisites. Save as draft while working.
5. Create exercises (question type, options, correct answers, explanations) and course quizzes (time limit, pass threshold, question order), then assign them.
6. Publish. Archive content that should no longer be offered.
Quiz scoring and progress tracking
The backend scores every attempt; the browser never sees an answer key and never decides a score.
1. The learner opens a quiz. The API returns questions and options only, without correct answers.
2. The learner submits their answers to POST /api/v1/quizzes/{quizId}/submit, or to POST /api/v1/exercises/{exerciseId}/submit for a lesson exercise.
3. Spring Boot checks the user's identity, loads the answer key from PostgreSQL and calculates the score.
4. It compares the score with the pass threshold configured on that assessment.
5. It saves the attempt (quiz_attempts or exercise_attempts) and updates learning_progress for that user, language, course and lesson.
6. The response returns the score, pass or fail, which answers were correct and incorrect, and an explanation for each.
7. The API identifies weak topics from the incorrect answers and recommends revision; the learner can retry or ask the AI Tutor to explain a wrong answer.
Supported question types: multiple choice, multiple select, fill in the blank, matching, sentence ordering, listening comprehension, reading comprehension and writing questions.
Progress is tracked per user, language, course and lesson. The data covers completed lessons and courses, quiz scores, learning time, vocabulary learned, grammar accuracy, listening and reading performance, speaking practice and writing submissions. Dashboard cards and charts are built from this stored data only.
AI Tutor flow
The tutor retrieves curated lesson content first, then generates, and labels what it produced.
[embed: node/31d3c902-7931]
* Context sent with each question: the authenticated user, current language, proficiency level, current course, lesson and topic, the selected word or sentence, and the question itself.
* What it can do: explain, simplify, translate, compare grammar, give examples, explain vocabulary, correct writing, explain incorrect quiz answers and answer questions about lesson material.
* How answers are labelled: a lesson-based explanation is clearly separated from any additional example the AI generated.
* Example: in the 은/는 lesson, a learner asks why 는 is used in 저는 학생이에요. The tutor explains what 는 means, why it fits this sentence, the role of 저, 는 and 학생이에요, adds one more example, and offers a short practice question if helpful.
* Fallback: if an external AI or speech service is not configured, the app uses a clearly documented development adapter and does not pretend the service is connected.
Database design
PostgreSQL holds a normalized, language-independent schema built through Flyway migrations. These are the planned tables; more can be added where justified.
Group
	Tables
	Purpose
	Identity
	users, user_profiles, roles, user_roles
	Accounts, profile data and USER / ADMIN roles
	Languages and levels
	languages, user_languages, learning_levels
	Supported languages, the languages each learner studies, and levels such as Beginner
	Curriculum
	learning_paths, courses, course_enrollments, lessons, lesson_sections, lesson_media, lesson_prerequisites
	The content hierarchy, ordering, media references, prerequisites and enrollments
	Language content
	vocabulary, grammar_topics
	Words and grammar topics referenced by lessons
	Practice
	exercises, exercise_options, exercise_attempts, quizzes, quiz_questions, quiz_attempts
	Questions, options, answer keys and saved attempts
	Learner records
	learning_progress, vocabulary_reviews, writing_submissions, speaking_attempts
	Progress per user, language, course and lesson; review schedule; submissions and recordings
	AI
	ai_conversations, ai_messages
	Saved tutor conversations per learner
	Rules the schema follows:
* Primary and foreign keys everywhere, indexes on frequently queried columns, and unique constraints where a value must not repeat.
* created_at and updated_at where appropriate, and an order column wherever content is ordered.
* A DRAFT, PUBLISHED or ARCHIVED state on content.
* Media is stored as references to object storage, never as binary data in PostgreSQL.
* Quiz answer keys are stored on the backend and are never sent to the browser.
* An ERD in Mermaid will be added to the project documentation once the schema is built.
API and security
The REST API uses consistent naming under /api/v1, validates every request, returns errors in one format and is documented with OpenAPI / Swagger.
Area
	Example endpoints
	Authentication
	POST /auth/register, /auth/login, /auth/refresh, /auth/logout
	Users
	GET and PUT /users/me, PUT /users/me/password
	Languages
	GET /languages, GET /users/me/languages
	Learning
	GET /learning-paths, /courses, /courses/{courseId}, /lessons/{lessonId}; POST /lessons/{lessonId}/complete
	Exercises and quizzes
	GET /lessons/{lessonId}/exercises, POST /exercises/{exerciseId}/submit, GET /quizzes/{quizId}, POST /quizzes/{quizId}/submit, GET /users/me/quiz-attempts
	Progress
	GET /users/me/progress, GET /users/me/dashboard
	Vocabulary
	GET /vocabulary, POST /vocabulary/{wordId}/save, GET /users/me/vocabulary, POST /vocabulary/reviews
	AI Tutor
	POST /ai/tutor/messages, GET /ai/conversations, GET /ai/conversations/{conversationId}
	Admin
	/admin/languages, /admin/learning-paths, /admin/courses, /admin/lessons, /admin/exercises, /admin/quizzes, /admin/media, /admin/users
	Security rules:
* Passwords are hashed with a secure algorithm; JWT access and refresh tokens are handled securely.
* Role-based access control is enforced in the backend, and user-owned records are authorized per user.
* CORS is configured, input is validated, and file uploads are validated.
* AI endpoints are rate limited.
* Configuration comes from environment variables with .env.example placeholders; no production secret is hardcoded.
* Logs never contain passwords or secrets, database work runs in transactions, and a global exception handler shapes all errors.
* Speaking practice does not claim accurate pronunciation scoring from ordinary speech-to-text; pronunciation feedback appears only where a reliable evaluation service is configured.
Seed content, build phases and prototype status
The app starts with a small Korean Beginner curriculum in four courses, built in ten phases, and so far only the clickable design prototype exists.
Seed curriculum: Korean Beginner path
Course
	Lessons
	01 Korean Foundations
	Introduction to Hangul, Korean Pronunciation, Basic Greetings, Basic Sentence Structure
	02 Basic Korean Grammar
	Korean Sentence Structure, 은/는, 이/가, 을/를, 에/에서, Basic Verb Conjugation, Present Tense, Past Tense, Future Tense, Negative Sentences
	03 Essential Vocabulary
	Greetings, Family, Numbers, Food, Places, Daily Activities
	04 Everyday Korean
	Introducing Yourself, Ordering Food, Asking for Directions, Shopping, Daily Conversations
	A small set of exercises and quizzes is added for demonstration. This is not a complete, academically validated curriculum; admins extend and improve it.
Build phases
Phase
	Scope
	Status
	1
	Inspect the repository and establish the architecture
	Not started
	2
	Project structure and documentation
	Not started
	3
	Database design and Flyway migrations
	Not started
	4
	Authentication and authorization
	Not started
	5
	Learning paths, courses, lessons and seed data
	Not started
	6
	Exercises, quizzes and progress tracking
	Not started
	7
	Learner Portal connected to real APIs
	Not started
	8
	Admin Portal and content management
	Not started
	9
	FastAPI AI Tutor connected to curated learning context
	Not started
	10
	Tests, Docker Compose, environment examples and setup documentation
	Not started
	After each phase: explain what was built, list the files changed, run tests or builds, fix errors, and update the documentation to match the real implementation. A feature is not called complete if it is only a placeholder or a mock.
Prototype status
The LinguaMate design prototype has seven clickable screens: learner dashboard, learning paths, grammar lesson with the AI Tutor panel, practice quiz and vocabulary flashcards, plus the admin dashboard and lesson editor. It uses sample data and scripted tutor replies; it is a design reference, not working software.