CREATE TABLE IF NOT EXISTS avatar_legacy_corrections (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 legacy_id uuid NOT NULL REFERENCES avatar_legacy_imports(id) ON DELETE RESTRICT,
 revision varchar(80) NOT NULL,
 candidate bytea NOT NULL CHECK(octet_length(candidate) BETWEEN 28 AND 10485760),
 sha256 varchar(64) NOT NULL CHECK(sha256=encode(sha256(candidate),'hex')),
 metadata jsonb NOT NULL, report jsonb NOT NULL,
 created_at timestamp NOT NULL DEFAULT now(),
 UNIQUE(legacy_id,revision)
);
CREATE TRIGGER avatar_correction_immutable BEFORE UPDATE OR DELETE ON avatar_legacy_corrections FOR EACH ROW EXECUTE FUNCTION immutable_legacy_avatar();
