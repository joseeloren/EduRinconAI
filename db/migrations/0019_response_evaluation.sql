CREATE TABLE evaluation_cases (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 centre_id uuid NOT NULL REFERENCES centres(id) ON DELETE RESTRICT,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE evaluation_case_versions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),case_id uuid NOT NULL REFERENCES evaluation_cases(id) ON DELETE RESTRICT,
 number integer NOT NULL CHECK(number>0),content jsonb NOT NULL,sha256 text NOT NULL,
 reviewer_id uuid REFERENCES users(id) ON DELETE RESTRICT,created_by_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(case_id,number),
 CHECK (sha256=encode(sha256(convert_to(content::text,'UTF8')),'hex'))
);
CREATE TABLE evaluation_answers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),version_id uuid NOT NULL REFERENCES evaluation_case_versions(id) ON DELETE RESTRICT,
 number integer NOT NULL CHECK(number BETWEEN 1 AND 12),response text NOT NULL CHECK(length(response) BETWEEN 1 AND 30000),
 source jsonb NOT NULL,assistant_version_id uuid REFERENCES assistant_versions(id) ON DELETE RESTRICT,
 created_by_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(version_id,number)
);
CREATE TABLE evaluation_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),answer_id uuid NOT NULL REFERENCES evaluation_answers(id) ON DELETE RESTRICT,
 actor_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,revision integer NOT NULL CHECK(revision>0),
 scores jsonb NOT NULL,note text NOT NULL CHECK(length(btrim(note)) BETWEEN 8 AND 2000),created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(answer_id,actor_id,revision)
);
CREATE TRIGGER evaluation_cases_immutable BEFORE UPDATE OR DELETE ON evaluation_cases FOR EACH ROW EXECUTE FUNCTION reject_assistant_evidence_mutation();
CREATE TRIGGER evaluation_versions_immutable BEFORE UPDATE OR DELETE ON evaluation_case_versions FOR EACH ROW EXECUTE FUNCTION reject_assistant_evidence_mutation();
CREATE TRIGGER evaluation_answers_immutable BEFORE UPDATE OR DELETE ON evaluation_answers FOR EACH ROW EXECUTE FUNCTION reject_assistant_evidence_mutation();
CREATE TRIGGER evaluation_reviews_immutable BEFORE UPDATE OR DELETE ON evaluation_reviews FOR EACH ROW EXECUTE FUNCTION reject_assistant_evidence_mutation();
