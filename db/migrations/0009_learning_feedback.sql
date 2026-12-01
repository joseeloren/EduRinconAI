CREATE TABLE IF NOT EXISTS learning_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), chat_id uuid NOT NULL UNIQUE REFERENCES chats(id) ON DELETE CASCADE,
 student_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 assistant_id uuid NOT NULL REFERENCES assistants(id) ON DELETE CASCADE,
 version_id uuid NOT NULL REFERENCES assistant_versions(id) ON DELETE RESTRICT,
 centre_id uuid NOT NULL REFERENCES centres(id) ON DELETE RESTRICT,
 course_id uuid REFERENCES courses(id) ON DELETE RESTRICT, activity_id uuid REFERENCES academic_activities(id) ON DELETE RESTRICT,
 module_id uuid REFERENCES curricular_modules(id) ON DELETE RESTRICT, period_id uuid REFERENCES academic_periods(id) ON DELETE RESTRICT,
 group_ids jsonb NOT NULL DEFAULT '[]', instrument varchar(40) NOT NULL,
 status varchar(20) NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN','DRAFT','SUBMITTED','SKIPPED')),
 revision integer NOT NULL DEFAULT 0, answers jsonb,
 started_at timestamp NOT NULL DEFAULT now(), finished_at timestamp, updated_at timestamp NOT NULL DEFAULT now(),
 last_seen_at timestamp, observed_seconds integer NOT NULL DEFAULT 0 CHECK(observed_seconds>=0)
);
CREATE TABLE IF NOT EXISTS learning_feedback_revisions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), session_id uuid NOT NULL REFERENCES learning_sessions(id) ON DELETE CASCADE,
 revision integer NOT NULL, command_id uuid NOT NULL, action varchar(20) NOT NULL, answers jsonb,
 created_at timestamp NOT NULL DEFAULT now(), UNIQUE(session_id,revision), UNIQUE(session_id,command_id)
);
CREATE TABLE IF NOT EXISTS learning_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), session_id uuid NOT NULL REFERENCES learning_sessions(id) ON DELETE CASCADE,
 event_key varchar(120) NOT NULL, kind varchar(40) NOT NULL CHECK(kind IN ('SESSION_STARTED','SESSION_FINISHED','STUDENT_MESSAGE','ASSISTANT_RESPONSE','RAG_RESULT','ERROR','SOURCE_OPENED','FEEDBACK_SUBMITTED','FEEDBACK_SKIPPED','ACTIVE_OBSERVED','SESSION_PAUSED')),
 result varchar(40), duration_ms integer, observed_seconds integer NOT NULL DEFAULT 0,
 created_at timestamp NOT NULL DEFAULT now(), UNIQUE(session_id,event_key)
);
CREATE INDEX IF NOT EXISTS learning_sessions_scope_idx ON learning_sessions(assistant_id,centre_id,started_at);
CREATE INDEX IF NOT EXISTS learning_events_session_time_idx ON learning_events(session_id,created_at);
CREATE OR REPLACE FUNCTION protect_feedback_history() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Feedback revisions are immutable'; END; $$;
DROP TRIGGER IF EXISTS feedback_history_immutable ON learning_feedback_revisions;
CREATE TRIGGER feedback_history_immutable BEFORE UPDATE ON learning_feedback_revisions FOR EACH ROW EXECUTE FUNCTION protect_feedback_history();
