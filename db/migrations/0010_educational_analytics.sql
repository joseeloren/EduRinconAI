ALTER TABLE users ADD COLUMN IF NOT EXISTS analytics_excluded boolean NOT NULL DEFAULT false;
ALTER TABLE assistants ADD COLUMN IF NOT EXISTS analytics_excluded boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS learning_events_month_idx ON learning_events(created_at,session_id);
CREATE INDEX IF NOT EXISTS learning_sessions_started_idx ON learning_sessions(started_at);
UPDATE assistants a SET analytics_excluded=true WHERE EXISTS (
 SELECT 1 FROM assistant_versions v WHERE v.id=a.latest_version_id AND v.config->>'limitations' LIKE 'PRUEBA SINTÉTICA.%'
) OR EXISTS (
 SELECT 1 FROM assistant_documents d JOIN document_versions v ON v.document_id=d.id
 WHERE d.assistant_id=a.id AND v.provenance LIKE 'Material sintético creado por encargo del administrador para probar el RAG%'
);
CREATE TABLE IF NOT EXISTS analytics_releases (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), month varchar(7) NOT NULL UNIQUE,
 policy varchar(40) NOT NULL, payload jsonb NOT NULL,
 created_by_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 created_at timestamp NOT NULL DEFAULT now(), withdrawn_at timestamp
);
CREATE OR REPLACE FUNCTION protect_analytics_release() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF NEW.month IS DISTINCT FROM OLD.month OR NEW.policy IS DISTINCT FROM OLD.policy OR NEW.payload IS DISTINCT FROM OLD.payload OR NEW.created_at IS DISTINCT FROM OLD.created_at OR NEW.created_by_id IS DISTINCT FROM OLD.created_by_id OR (OLD.withdrawn_at IS NOT NULL AND NEW.withdrawn_at IS DISTINCT FROM OLD.withdrawn_at) THEN
 RAISE EXCEPTION 'Published analytics are immutable'; END IF;
 RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS analytics_release_immutable ON analytics_releases;
CREATE TRIGGER analytics_release_immutable BEFORE UPDATE ON analytics_releases FOR EACH ROW EXECUTE FUNCTION protect_analytics_release();
