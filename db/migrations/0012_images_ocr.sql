ALTER TABLE document_versions ADD COLUMN IF NOT EXISTS ocr_data jsonb;
CREATE TABLE IF NOT EXISTS chat_images (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),chat_id uuid NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
 run_id uuid REFERENCES assistant_runs(id) ON DELETE SET NULL,bytes bytea NOT NULL,
 original_hash varchar(64) NOT NULL,normalized_hash varchar(64) NOT NULL,width integer NOT NULL,height integer NOT NULL,
 ocr jsonb NOT NULL,created_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_images_chat_idx ON chat_images(chat_id);
CREATE OR REPLACE FUNCTION protect_ocr_review() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF OLD.ocr_data IS NOT NULL AND NEW.ocr_data IS DISTINCT FROM OLD.ocr_data THEN RAISE EXCEPTION 'OCR evidence is immutable'; END IF; RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS document_ocr_immutable ON document_versions;
CREATE TRIGGER document_ocr_immutable BEFORE UPDATE ON document_versions FOR EACH ROW EXECUTE FUNCTION protect_ocr_review();
