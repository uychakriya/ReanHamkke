-- Books library: recommended books per language, optionally with a PDF the admin has the right to share.

-- 1. Allow PDF documents in media_assets. V1 created the type CHECK without a name, so drop whichever
--    CHECK constraint on media_assets mentions the type column, then add a named one.
DO $$
DECLARE
    c record;
BEGIN
    FOR c IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'media_assets'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ILIKE '%type%'
    LOOP
        EXECUTE format('ALTER TABLE media_assets DROP CONSTRAINT %I', c.conname);
    END LOOP;
END $$;

ALTER TABLE media_assets
    ADD CONSTRAINT media_assets_type_check CHECK (type IN ('IMAGE', 'AUDIO', 'DOCUMENT'));

-- 2. Books
CREATE TABLE books (
    id               BIGSERIAL PRIMARY KEY,
    language_id      BIGINT       NOT NULL REFERENCES languages (id),
    level_id         BIGINT REFERENCES learning_levels (id),
    title            VARCHAR(200) NOT NULL,
    subtitle         VARCHAR(200),
    author           VARCHAR(200),
    publisher        VARCHAR(200),
    description      TEXT,
    cover_media_id   BIGINT REFERENCES media_assets (id) ON DELETE SET NULL,
    file_media_id    BIGINT REFERENCES media_assets (id) ON DELETE SET NULL,
    external_url     VARCHAR(500),
    rights_confirmed BOOLEAN      NOT NULL DEFAULT FALSE,
    status           VARCHAR(16)  NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    order_index      INT          NOT NULL DEFAULT 0,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_books_language_status_order ON books (language_id, status, order_index);
