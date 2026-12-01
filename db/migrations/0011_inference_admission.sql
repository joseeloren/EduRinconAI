CREATE TABLE IF NOT EXISTS inference_control (
 id integer PRIMARY KEY CHECK(id=1), capacity integer NOT NULL DEFAULT 1 CHECK(capacity BETWEEN 1 AND 256),
 queue_limit integer NOT NULL DEFAULT 50 CHECK(queue_limit BETWEEN 0 AND 500),
 max_wait_ms integer NOT NULL DEFAULT 300000 CHECK(max_wait_ms BETWEEN 1000 AND 1800000),
 run_timeout_ms integer NOT NULL DEFAULT 300000 CHECK(run_timeout_ms BETWEEN 1000 AND 1800000),
 max_output_tokens integer NOT NULL DEFAULT 2048 CHECK(max_output_tokens BETWEEN 64 AND 8192),
 max_input_chars integer NOT NULL DEFAULT 24000 CHECK(max_input_chars BETWEEN 1000 AND 100000),
 paused boolean NOT NULL DEFAULT false, ingestion_paused boolean NOT NULL DEFAULT false,
 updated_at timestamp NOT NULL DEFAULT now()
);
INSERT INTO inference_control(id) VALUES(1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS inference_requests (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 assistant_id uuid NOT NULL REFERENCES assistants(id) ON DELETE RESTRICT,
 version_id uuid NOT NULL REFERENCES assistant_versions(id) ON DELETE RESTRICT,
 chat_id uuid REFERENCES chats(id) ON DELETE SET NULL, run_id uuid REFERENCES assistant_runs(id) ON DELETE SET NULL,
 kind varchar(10) NOT NULL CHECK(kind IN ('CHAT','QUIZ')),
 state varchar(20) NOT NULL CHECK(state IN ('WAITING','RUNNING','STOPPING','ORPHANED','COMPLETE','FAILED','CANCELLED','EXPIRED')),
 sequence bigserial NOT NULL UNIQUE, token uuid NOT NULL, route_key varchar(64) NOT NULL, route_capacity integer NOT NULL DEFAULT 1 CHECK(route_capacity BETWEEN 1 AND 256),
 created_at timestamp NOT NULL DEFAULT now(), started_at timestamp, finished_at timestamp,
 wait_until timestamp NOT NULL, lease_until timestamp NOT NULL, code varchar(40),
 provider_id varchar(80) NOT NULL, model_id varchar(255) NOT NULL, model_revision text,
 prompt_tokens integer, completion_tokens integer
);
CREATE UNIQUE INDEX IF NOT EXISTS inference_user_active_unique ON inference_requests(user_id) WHERE state IN ('WAITING','RUNNING','STOPPING','ORPHANED');
CREATE INDEX IF NOT EXISTS inference_state_sequence_idx ON inference_requests(state,sequence);
CREATE TABLE IF NOT EXISTS inference_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 action varchar(40) NOT NULL, settings jsonb NOT NULL, created_at timestamp NOT NULL DEFAULT now()
);
