ALTER TABLE users ADD COLUMN session_version integer NOT NULL DEFAULT 0;
CREATE TABLE password_change_attempts (
 user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 attempts integer NOT NULL,
 window_started_at timestamptz NOT NULL DEFAULT now()
);
