-- Email reminders: a per-user opt-out, and a log so each person gets at most one email of a kind per day.
ALTER TABLE user_profiles ADD COLUMN email_notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE email_notification_log (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    kind       VARCHAR(40) NOT NULL,
    sent_on    DATE        NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ux_email_notification_once_per_day UNIQUE (user_id, kind, sent_on)
);
