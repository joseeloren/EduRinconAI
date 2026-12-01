ALTER TABLE assistant_runs ADD COLUMN IF NOT EXISTS retrieval jsonb;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS run_id uuid;
CREATE INDEX IF NOT EXISTS messages_run_idx ON messages(run_id);
CREATE OR REPLACE FUNCTION protect_rag_evidence() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF OLD.retrieval IS NOT NULL AND NEW.retrieval IS DISTINCT FROM OLD.retrieval THEN RAISE EXCEPTION 'Retrieval evidence is immutable'; END IF; RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS rag_evidence_immutable ON assistant_runs;
CREATE TRIGGER rag_evidence_immutable BEFORE UPDATE ON assistant_runs FOR EACH ROW EXECUTE FUNCTION protect_rag_evidence();
