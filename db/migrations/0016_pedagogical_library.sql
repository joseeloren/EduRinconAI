CREATE TABLE pedagogical_templates (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 centre_id uuid REFERENCES centres(id) ON DELETE RESTRICT, archived boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE pedagogical_template_versions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), template_id uuid NOT NULL REFERENCES pedagogical_templates(id) ON DELETE RESTRICT,
 number integer NOT NULL CHECK(number>0), config jsonb NOT NULL CHECK(jsonb_typeof(config)='object'),
 sha256 text NOT NULL CHECK(sha256=encode(sha256(convert_to(config::text,'UTF8')),'hex')),
 reviewer_id uuid REFERENCES users(id) ON DELETE RESTRICT, created_by_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(template_id,number)
);
CREATE TABLE pedagogical_template_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), version_id uuid NOT NULL UNIQUE REFERENCES pedagogical_template_versions(id) ON DELETE RESTRICT,
 actor_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT, decision text NOT NULL CHECK(decision IN ('APPROVE','REQUEST_CHANGES')),
 note text NOT NULL CHECK(length(trim(note)) BETWEEN 8 AND 4000), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pedagogical_templates_scope ON pedagogical_templates(centre_id,owner_id,created_at);
CREATE INDEX pedagogical_template_versions_history ON pedagogical_template_versions(template_id,number DESC);
CREATE TRIGGER pedagogical_template_versions_immutable BEFORE UPDATE OR DELETE ON pedagogical_template_versions FOR EACH ROW EXECUTE FUNCTION reject_assistant_evidence_mutation();
CREATE TRIGGER pedagogical_template_reviews_immutable BEFORE UPDATE OR DELETE ON pedagogical_template_reviews FOR EACH ROW EXECUTE FUNCTION reject_assistant_evidence_mutation();
CREATE FUNCTION protect_pedagogical_template_identity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Archive templates instead of deleting history'; END IF;
 IF NEW.id IS DISTINCT FROM OLD.id OR NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.centre_id IS DISTINCT FROM OLD.centre_id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN RAISE EXCEPTION 'Template identity is immutable'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER pedagogical_templates_identity BEFORE UPDATE OR DELETE ON pedagogical_templates FOR EACH ROW EXECUTE FUNCTION protect_pedagogical_template_identity();
