CREATE TABLE IF NOT EXISTS avatar_legacy_imports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_name varchar(180) NOT NULL UNIQUE,
 original bytea NOT NULL CHECK(octet_length(original)<=104857600), sha256 varchar(64) NOT NULL,
 original_owner_id uuid REFERENCES users(id) ON DELETE RESTRICT, centre_id uuid REFERENCES centres(id) ON DELETE RESTRICT,
 review jsonb NOT NULL, candidate bytea CHECK(octet_length(candidate)<=10485760), candidate_sha256 varchar(64), candidate_metadata jsonb,
 created_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS avatar_legacy_adoptions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), legacy_id uuid NOT NULL UNIQUE REFERENCES avatar_legacy_imports(id) ON DELETE RESTRICT,
 asset_id uuid NOT NULL UNIQUE REFERENCES avatar_assets(id) ON DELETE RESTRICT, reviewer_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 permission_note text NOT NULL,created_at timestamp NOT NULL DEFAULT now()
);
CREATE OR REPLACE FUNCTION immutable_legacy_avatar() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 RAISE EXCEPTION 'Legacy avatar evidence is immutable';
END; $$;
CREATE TRIGGER avatar_legacy_immutable BEFORE UPDATE OR DELETE ON avatar_legacy_imports FOR EACH ROW EXECUTE FUNCTION immutable_legacy_avatar();
CREATE TRIGGER avatar_adoption_immutable BEFORE UPDATE OR DELETE ON avatar_legacy_adoptions FOR EACH ROW EXECUTE FUNCTION immutable_legacy_avatar();
