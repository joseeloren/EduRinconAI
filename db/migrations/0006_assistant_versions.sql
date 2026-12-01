ALTER TABLE assistants ADD COLUMN IF NOT EXISTS latest_version_id uuid, ADD COLUMN IF NOT EXISTS published_version_id uuid, ADD COLUMN IF NOT EXISTS workflow_status varchar(20) NOT NULL DEFAULT 'DRAFT', ADD COLUMN IF NOT EXISTS is_enabled boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS assistant_versions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),source_version_id uuid,change_note text NOT NULL DEFAULT '',assistant_id uuid NOT NULL REFERENCES assistants(id) ON DELETE RESTRICT,number integer NOT NULL CHECK(number>0),config jsonb NOT NULL,created_by_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,created_at timestamp NOT NULL DEFAULT now());
CREATE UNIQUE INDEX IF NOT EXISTS assistant_versions_number_unique ON assistant_versions(assistant_id,number);
CREATE TABLE IF NOT EXISTS assistant_reviews(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),assistant_id uuid NOT NULL REFERENCES assistants(id) ON DELETE RESTRICT,version_id uuid NOT NULL REFERENCES assistant_versions(id) ON DELETE RESTRICT,actor_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,action varchar(30) NOT NULL,note text NOT NULL,created_at timestamp NOT NULL DEFAULT now());
ALTER TABLE chats ADD COLUMN IF NOT EXISTS assistant_version_id uuid REFERENCES assistant_versions(id) ON DELETE RESTRICT;
CREATE TABLE IF NOT EXISTS assistant_runs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),chat_id uuid NOT NULL REFERENCES chats(id) ON DELETE CASCADE,version_id uuid NOT NULL REFERENCES assistant_versions(id) ON DELETE RESTRICT,kind varchar(20) NOT NULL,status varchar(20) NOT NULL,started_at timestamp NOT NULL DEFAULT now(),finished_at timestamp);
CREATE OR REPLACE FUNCTION reject_assistant_evidence_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Assistant evidence is immutable'; END; $$;
DROP TRIGGER IF EXISTS assistant_versions_immutable ON assistant_versions;
CREATE TRIGGER assistant_versions_immutable BEFORE UPDATE OR DELETE ON assistant_versions FOR EACH ROW EXECUTE FUNCTION reject_assistant_evidence_mutation();
DROP TRIGGER IF EXISTS assistant_reviews_immutable ON assistant_reviews;
CREATE TRIGGER assistant_reviews_immutable BEFORE UPDATE OR DELETE ON assistant_reviews FOR EACH ROW EXECUTE FUNCTION reject_assistant_evidence_mutation();
-- Previous assistants stay in draft, unpublished; previous chats retain NULL version (unknown).
