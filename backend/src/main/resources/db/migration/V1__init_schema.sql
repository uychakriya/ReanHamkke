-- ReanHamkke core schema. Language-independent: adding a language adds rows, not tables.

-- ---------- Identity ----------
CREATE TABLE roles (
    id   SMALLSERIAL PRIMARY KEY,
    name VARCHAR(32) NOT NULL UNIQUE
);

CREATE TABLE users (
    id             BIGSERIAL PRIMARY KEY,
    email          VARCHAR(255) NOT NULL,
    password_hash  VARCHAR(100) NOT NULL,
    active         BOOLEAN      NOT NULL DEFAULT TRUE,
    last_active_at TIMESTAMPTZ,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_users_email_lower ON users (lower(email));

CREATE TABLE user_roles (
    user_id BIGINT   NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    role_id SMALLINT NOT NULL REFERENCES roles (id),
    PRIMARY KEY (user_id, role_id)
);

-- ---------- Languages & levels ----------
CREATE TABLE languages (
    id          BIGSERIAL PRIMARY KEY,
    code        VARCHAR(10)  NOT NULL UNIQUE,
    name        VARCHAR(100) NOT NULL,
    native_name VARCHAR(100) NOT NULL,
    active      BOOLEAN      NOT NULL DEFAULT TRUE,
    order_index INT          NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE learning_levels (
    id          BIGSERIAL PRIMARY KEY,
    language_id BIGINT       NOT NULL REFERENCES languages (id) ON DELETE CASCADE,
    code        VARCHAR(32)  NOT NULL,
    name        VARCHAR(100) NOT NULL,
    order_index INT          NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (language_id, code)
);

CREATE TABLE user_profiles (
    user_id               BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    display_name          VARCHAR(100) NOT NULL,
    current_language_id   BIGINT REFERENCES languages (id),
    current_level_id      BIGINT REFERENCES learning_levels (id),
    daily_goal_minutes    INT          NOT NULL DEFAULT 15 CHECK (daily_goal_minutes BETWEEN 5 AND 120),
    notifications_enabled BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE user_languages (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    language_id BIGINT      NOT NULL REFERENCES languages (id),
    level_id    BIGINT REFERENCES learning_levels (id),
    is_current  BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, language_id)
);

-- ---------- Auth tokens (stored hashed) ----------
CREATE TABLE refresh_tokens (
    id             BIGSERIAL PRIMARY KEY,
    user_id        BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash     VARCHAR(64) NOT NULL UNIQUE,
    expires_at     TIMESTAMPTZ NOT NULL,
    revoked_at     TIMESTAMPTZ,
    replaced_by_id BIGINT REFERENCES refresh_tokens (id),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_refresh_tokens_user ON refresh_tokens (user_id);

CREATE TABLE password_reset_tokens (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_password_reset_tokens_user ON password_reset_tokens (user_id);

-- ---------- Media (references to object storage only) ----------
CREATE TABLE media_assets (
    id           BIGSERIAL PRIMARY KEY,
    type         VARCHAR(16)  NOT NULL CHECK (type IN ('IMAGE', 'AUDIO')),
    filename     VARCHAR(255) NOT NULL,
    storage_key  VARCHAR(512) NOT NULL UNIQUE,
    content_type VARCHAR(100) NOT NULL,
    size_bytes   BIGINT       NOT NULL,
    alt_text     VARCHAR(500),
    uploaded_by  BIGINT REFERENCES users (id) ON DELETE SET NULL,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_media_assets_type ON media_assets (type);

-- ---------- Curriculum ----------
CREATE TABLE learning_paths (
    id          BIGSERIAL PRIMARY KEY,
    language_id BIGINT       NOT NULL REFERENCES languages (id),
    level_id    BIGINT       NOT NULL REFERENCES learning_levels (id),
    title       VARCHAR(200) NOT NULL,
    description TEXT         NOT NULL DEFAULT '',
    objectives  JSONB        NOT NULL DEFAULT '[]'::jsonb,
    order_index INT          NOT NULL DEFAULT 0,
    status      VARCHAR(16)  NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_learning_paths_language_status ON learning_paths (language_id, status, order_index);

CREATE TABLE courses (
    id                BIGSERIAL PRIMARY KEY,
    path_id           BIGINT       NOT NULL REFERENCES learning_paths (id),
    code              VARCHAR(16)  NOT NULL,
    title             VARCHAR(200) NOT NULL,
    description       TEXT         NOT NULL DEFAULT '',
    order_index       INT          NOT NULL DEFAULT 0,
    estimated_minutes INT          NOT NULL DEFAULT 0,
    status            VARCHAR(16)  NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (path_id, code)
);
CREATE INDEX ix_courses_path_status ON courses (path_id, status, order_index);

CREATE TABLE course_enrollments (
    id           BIGSERIAL PRIMARY KEY,
    user_id      BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    course_id    BIGINT      NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    enrolled_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ,
    UNIQUE (user_id, course_id)
);

CREATE TABLE lessons (
    id                 BIGSERIAL PRIMARY KEY,
    course_id          BIGINT       NOT NULL REFERENCES courses (id),
    title              VARCHAR(200) NOT NULL,
    subtitle           VARCHAR(300),
    summary            TEXT,
    skill              VARCHAR(20)  NOT NULL CHECK (skill IN ('GRAMMAR', 'VOCABULARY', 'READING', 'LISTENING', 'SPEAKING', 'WRITING', 'PRONUNCIATION')),
    order_index        INT          NOT NULL DEFAULT 0,
    estimated_minutes  INT          NOT NULL DEFAULT 10,
    practice_pass_mark INT          NOT NULL DEFAULT 70 CHECK (practice_pass_mark BETWEEN 0 AND 100),
    status             VARCHAR(16)  NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_lessons_course_status ON lessons (course_id, status, order_index);

CREATE TABLE lesson_sections (
    id          BIGSERIAL PRIMARY KEY,
    lesson_id   BIGINT       NOT NULL REFERENCES lessons (id) ON DELETE CASCADE,
    type        VARCHAR(32)  NOT NULL CHECK (type IN ('GRAMMAR_PATTERN', 'TEXT', 'EXAMPLES', 'COMMON_MISTAKES', 'LINKS', 'READING', 'AUDIO', 'IMAGE', 'TIP')),
    title       VARCHAR(200) NOT NULL,
    body        TEXT,
    data        JSONB        NOT NULL DEFAULT '{}'::jsonb,
    media_id    BIGINT REFERENCES media_assets (id) ON DELETE SET NULL,
    order_index INT          NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_lesson_sections_lesson ON lesson_sections (lesson_id, order_index);

CREATE TABLE lesson_media (
    lesson_id   BIGINT NOT NULL REFERENCES lessons (id) ON DELETE CASCADE,
    order_index INT    NOT NULL,
    media_id    BIGINT NOT NULL REFERENCES media_assets (id) ON DELETE CASCADE,
    PRIMARY KEY (lesson_id, order_index)
);
CREATE INDEX ix_lesson_media_media ON lesson_media (media_id);

CREATE TABLE lesson_prerequisites (
    lesson_id              BIGINT NOT NULL REFERENCES lessons (id) ON DELETE CASCADE,
    prerequisite_lesson_id BIGINT NOT NULL REFERENCES lessons (id) ON DELETE CASCADE,
    PRIMARY KEY (lesson_id, prerequisite_lesson_id),
    CHECK (lesson_id <> prerequisite_lesson_id)
);
CREATE INDEX ix_lesson_prerequisites_prereq ON lesson_prerequisites (prerequisite_lesson_id);

-- ---------- Language content ----------
CREATE TABLE vocabulary (
    id                  BIGSERIAL PRIMARY KEY,
    language_id         BIGINT       NOT NULL REFERENCES languages (id),
    term                VARCHAR(200) NOT NULL,
    romanization        VARCHAR(200) NOT NULL DEFAULT '',
    meaning             VARCHAR(300) NOT NULL,
    part_of_speech      VARCHAR(50),
    example_sentence    VARCHAR(500),
    example_translation VARCHAR(500),
    audio_media_id      BIGINT REFERENCES media_assets (id) ON DELETE SET NULL,
    image_media_id      BIGINT REFERENCES media_assets (id) ON DELETE SET NULL,
    topic               VARCHAR(100),
    status              VARCHAR(16)  NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (language_id, term, meaning)
);
CREATE INDEX ix_vocabulary_language_topic ON vocabulary (language_id, topic);

CREATE TABLE lesson_vocabulary (
    lesson_id     BIGINT NOT NULL REFERENCES lessons (id) ON DELETE CASCADE,
    order_index   INT    NOT NULL,
    vocabulary_id BIGINT NOT NULL REFERENCES vocabulary (id) ON DELETE CASCADE,
    PRIMARY KEY (lesson_id, order_index)
);
CREATE INDEX ix_lesson_vocabulary_vocab ON lesson_vocabulary (vocabulary_id);

CREATE TABLE grammar_topics (
    id          BIGSERIAL PRIMARY KEY,
    language_id BIGINT       NOT NULL REFERENCES languages (id),
    title       VARCHAR(200) NOT NULL,
    pattern     VARCHAR(200) NOT NULL DEFAULT '',
    summary     TEXT         NOT NULL DEFAULT '',
    status      VARCHAR(16)  NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (language_id, title)
);

CREATE TABLE lesson_grammar_topics (
    lesson_id        BIGINT NOT NULL REFERENCES lessons (id) ON DELETE CASCADE,
    grammar_topic_id BIGINT NOT NULL REFERENCES grammar_topics (id) ON DELETE CASCADE,
    PRIMARY KEY (lesson_id, grammar_topic_id)
);

-- ---------- Practice ----------
-- exercises = questions. lesson_id set => lesson practice question; quiz questions link through quiz_questions.
CREATE TABLE exercises (
    id               BIGSERIAL PRIMARY KEY,
    lesson_id        BIGINT REFERENCES lessons (id) ON DELETE CASCADE,
    type             VARCHAR(32)  NOT NULL CHECK (type IN ('MULTIPLE_CHOICE', 'MULTIPLE_SELECT', 'FILL_IN_BLANK', 'MATCHING', 'SENTENCE_ORDERING', 'LISTENING', 'READING', 'WRITING')),
    skill            VARCHAR(20)  NOT NULL DEFAULT 'GRAMMAR',
    prompt           TEXT         NOT NULL,
    instructions     TEXT,
    passage          TEXT,
    media_id         BIGINT REFERENCES media_assets (id) ON DELETE SET NULL,
    topic            VARCHAR(100) NOT NULL,
    explanation      TEXT         NOT NULL DEFAULT '',
    accepted_answers JSONB        NOT NULL DEFAULT '[]'::jsonb,
    order_index      INT          NOT NULL DEFAULT 0,
    status           VARCHAR(16)  NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_exercises_lesson ON exercises (lesson_id, status, order_index);
CREATE INDEX ix_exercises_topic ON exercises (topic);

CREATE TABLE exercise_options (
    id             BIGSERIAL PRIMARY KEY,
    exercise_id    BIGINT       NOT NULL REFERENCES exercises (id) ON DELETE CASCADE,
    text           VARCHAR(500) NOT NULL,
    correct        BOOLEAN      NOT NULL DEFAULT FALSE,
    side           VARCHAR(8) CHECK (side IN ('LEFT', 'RIGHT')),
    match_key      VARCHAR(50),
    order_position INT,
    order_index    INT          NOT NULL DEFAULT 0
);
CREATE INDEX ix_exercise_options_exercise ON exercise_options (exercise_id, order_index);

CREATE TABLE quizzes (
    id                 BIGSERIAL PRIMARY KEY,
    course_id          BIGINT       NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    title              VARCHAR(200) NOT NULL,
    pass_mark          INT          NOT NULL DEFAULT 70 CHECK (pass_mark BETWEEN 0 AND 100),
    time_limit_seconds INT,
    shuffle_questions  BOOLEAN      NOT NULL DEFAULT FALSE,
    status             VARCHAR(16)  NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_quizzes_course ON quizzes (course_id, status);

CREATE TABLE quiz_questions (
    quiz_id     BIGINT NOT NULL REFERENCES quizzes (id) ON DELETE CASCADE,
    order_index INT    NOT NULL,
    exercise_id BIGINT NOT NULL REFERENCES exercises (id) ON DELETE CASCADE,
    PRIMARY KEY (quiz_id, order_index)
);
CREATE INDEX ix_quiz_questions_exercise ON quiz_questions (exercise_id);

-- One row per assessment submission (course quiz or lesson practice set).
CREATE TABLE quiz_attempts (
    id               BIGSERIAL PRIMARY KEY,
    user_id          BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    kind             VARCHAR(20) NOT NULL CHECK (kind IN ('QUIZ', 'LESSON_PRACTICE')),
    quiz_id          BIGINT REFERENCES quizzes (id) ON DELETE SET NULL,
    lesson_id        BIGINT REFERENCES lessons (id) ON DELETE SET NULL,
    title            VARCHAR(200) NOT NULL,
    score            INT         NOT NULL,
    correct_count    INT         NOT NULL,
    total_count      INT         NOT NULL,
    passed           BOOLEAN     NOT NULL,
    pass_mark        INT         NOT NULL,
    duration_seconds INT,
    answers          JSONB       NOT NULL DEFAULT '[]'::jsonb,
    results          JSONB       NOT NULL DEFAULT '[]'::jsonb,
    weak_topics      JSONB       NOT NULL DEFAULT '[]'::jsonb,
    submitted_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_quiz_attempts_user_submitted ON quiz_attempts (user_id, submitted_at DESC);
CREATE INDEX ix_quiz_attempts_quiz ON quiz_attempts (quiz_id);

-- One row per answered question (single exercise submit, or each question in an assessment).
CREATE TABLE exercise_attempts (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    exercise_id     BIGINT      NOT NULL REFERENCES exercises (id) ON DELETE CASCADE,
    quiz_attempt_id BIGINT REFERENCES quiz_attempts (id) ON DELETE CASCADE,
    answer          JSONB       NOT NULL DEFAULT '{}'::jsonb,
    correct         BOOLEAN     NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_exercise_attempts_user ON exercise_attempts (user_id, created_at DESC);
CREATE INDEX ix_exercise_attempts_exercise ON exercise_attempts (exercise_id);

-- ---------- Learner records ----------
CREATE TABLE learning_progress (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    language_id   BIGINT      NOT NULL REFERENCES languages (id),
    course_id     BIGINT      NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    lesson_id     BIGINT      NOT NULL REFERENCES lessons (id) ON DELETE CASCADE,
    state         VARCHAR(16) NOT NULL CHECK (state IN ('IN_PROGRESS', 'COMPLETED')),
    started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at  TIMESTAMPTZ,
    minutes_spent INT         NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, lesson_id)
);
CREATE INDEX ix_learning_progress_user_course ON learning_progress (user_id, course_id);
CREATE INDEX ix_learning_progress_completed ON learning_progress (completed_at);

CREATE TABLE learning_time (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    activity_date DATE        NOT NULL,
    minutes       INT         NOT NULL DEFAULT 0 CHECK (minutes >= 0),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, activity_date)
);

-- Saved words + SM-2 state (one row per user/word).
CREATE TABLE vocabulary_reviews (
    id               BIGSERIAL PRIMARY KEY,
    user_id          BIGINT        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    vocabulary_id    BIGINT        NOT NULL REFERENCES vocabulary (id) ON DELETE CASCADE,
    repetitions      INT           NOT NULL DEFAULT 0,
    interval_days    INT           NOT NULL DEFAULT 0,
    ease_factor      NUMERIC(4, 2) NOT NULL DEFAULT 2.50,
    next_review_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    last_reviewed_at TIMESTAMPTZ,
    last_rating      VARCHAR(8),
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (user_id, vocabulary_id)
);
CREATE INDEX ix_vocabulary_reviews_due ON vocabulary_reviews (user_id, next_review_at);

-- Append-only log of each flashcard rating (drives XP, "reviewed today" and streaks).
CREATE TABLE vocabulary_review_log (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    vocabulary_id BIGINT      NOT NULL REFERENCES vocabulary (id) ON DELETE CASCADE,
    rating        VARCHAR(8)  NOT NULL,
    reviewed_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_vocabulary_review_log_user ON vocabulary_review_log (user_id, reviewed_at);

CREATE TABLE writing_submissions (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    exercise_id BIGINT REFERENCES exercises (id) ON DELETE SET NULL,
    lesson_id   BIGINT REFERENCES lessons (id) ON DELETE SET NULL,
    text        TEXT        NOT NULL,
    correct     BOOLEAN,
    feedback    TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_writing_submissions_user ON writing_submissions (user_id, created_at DESC);

CREATE TABLE speaking_attempts (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    lesson_id  BIGINT REFERENCES lessons (id) ON DELETE SET NULL,
    media_id   BIGINT REFERENCES media_assets (id) ON DELETE SET NULL,
    transcript TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_speaking_attempts_user ON speaking_attempts (user_id, created_at DESC);

-- ---------- AI ----------
CREATE TABLE ai_conversations (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    lesson_id  BIGINT REFERENCES lessons (id) ON DELETE SET NULL,
    title      VARCHAR(200) NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_ai_conversations_user ON ai_conversations (user_id, updated_at DESC);

CREATE TABLE ai_messages (
    id                BIGSERIAL PRIMARY KEY,
    conversation_id   BIGINT      NOT NULL REFERENCES ai_conversations (id) ON DELETE CASCADE,
    role              VARCHAR(16) NOT NULL CHECK (role IN ('USER', 'ASSISTANT')),
    content           TEXT        NOT NULL,
    lesson_based      TEXT,
    ai_generated      TEXT,
    practice_question TEXT,
    sources           JSONB       NOT NULL DEFAULT '[]'::jsonb,
    provider          VARCHAR(50),
    dev_adapter       BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_ai_messages_conversation ON ai_messages (conversation_id, id);

CREATE TABLE ai_settings (
    id                      SMALLINT PRIMARY KEY CHECK (id = 1),
    provider                VARCHAR(50)  NOT NULL DEFAULT 'dev-adapter',
    model                   VARCHAR(100) NOT NULL DEFAULT '',
    enabled                 BOOLEAN      NOT NULL DEFAULT TRUE,
    feature_explain         BOOLEAN      NOT NULL DEFAULT TRUE,
    feature_translate       BOOLEAN      NOT NULL DEFAULT TRUE,
    feature_correct_writing BOOLEAN      NOT NULL DEFAULT TRUE,
    feature_examples        BOOLEAN      NOT NULL DEFAULT TRUE,
    rate_limit_per_minute   INT          NOT NULL DEFAULT 10 CHECK (rate_limit_per_minute BETWEEN 1 AND 1000),
    created_at              TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE ai_usage (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT REFERENCES users (id) ON DELETE SET NULL,
    lesson_id       BIGINT REFERENCES lessons (id) ON DELETE SET NULL,
    conversation_id BIGINT REFERENCES ai_conversations (id) ON DELETE SET NULL,
    intent          VARCHAR(32),
    provider        VARCHAR(50),
    model           VARCHAR(100),
    success         BOOLEAN     NOT NULL,
    error_code      VARCHAR(50),
    latency_ms      INT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_ai_usage_created ON ai_usage (created_at);
CREATE INDEX ix_ai_usage_user_created ON ai_usage (user_id, created_at);

-- ---------- Reference data ----------
INSERT INTO roles (name) VALUES ('USER'), ('ADMIN');
INSERT INTO ai_settings (id) VALUES (1);
