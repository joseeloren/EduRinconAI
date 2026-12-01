CREATE TABLE IF NOT EXISTS avatar_assets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 centre_id uuid REFERENCES centres(id) ON DELETE RESTRICT, name varchar(160) NOT NULL,
 bytes bytea NOT NULL CHECK(octet_length(bytes)<=10485760), sha256 varchar(64) NOT NULL,
 metadata jsonb NOT NULL, provenance text NOT NULL, license text NOT NULL,
 retired boolean NOT NULL DEFAULT false,created_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS avatar_assets_owner_idx ON avatar_assets(owner_id);
CREATE OR REPLACE FUNCTION immutable_avatar_asset() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Avatar evidence cannot be deleted'; END IF;
 IF ROW(NEW.bytes,NEW.sha256,NEW.owner_id,NEW.centre_id,NEW.metadata,NEW.provenance,NEW.license) IS DISTINCT FROM ROW(OLD.bytes,OLD.sha256,OLD.owner_id,OLD.centre_id,OLD.metadata,OLD.provenance,OLD.license) THEN RAISE EXCEPTION 'Avatar evidence is immutable'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER avatar_asset_immutable BEFORE UPDATE OR DELETE ON avatar_assets FOR EACH ROW EXECUTE FUNCTION immutable_avatar_asset();
