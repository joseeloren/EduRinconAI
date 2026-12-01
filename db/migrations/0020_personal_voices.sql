CREATE TABLE personal_voices (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 centre_id uuid REFERENCES centres(id) ON DELETE RESTRICT, name varchar(100) NOT NULL,
 language varchar(2) NOT NULL CHECK(language IN ('es','en')), transcript text NOT NULL CHECK(length(transcript) BETWEEN 10 AND 2000),
 bytes bytea NOT NULL CHECK(octet_length(bytes) BETWEEN 144000 AND 1440100), sha256 varchar(64) NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),
 duration_ms integer NOT NULL CHECK(duration_ms BETWEEN 3000 AND 30000), consent_policy text NOT NULL CHECK(consent_policy='own-voice-v1'),
 created_at timestamp NOT NULL DEFAULT now(), retired_at timestamp
);
CREATE UNIQUE INDEX personal_voice_owner_name ON personal_voices(owner_id,lower(name));
CREATE INDEX personal_voice_scope ON personal_voices(owner_id,centre_id);
CREATE FUNCTION immutable_personal_voice() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Voice evidence cannot be deleted'; END IF;
 IF ROW(NEW.id,NEW.owner_id,NEW.centre_id,NEW.name,NEW.language,NEW.transcript,NEW.bytes,NEW.sha256,NEW.duration_ms,NEW.consent_policy,NEW.created_at)
 IS DISTINCT FROM ROW(OLD.id,OLD.owner_id,OLD.centre_id,OLD.name,OLD.language,OLD.transcript,OLD.bytes,OLD.sha256,OLD.duration_ms,OLD.consent_policy,OLD.created_at)
 THEN RAISE EXCEPTION 'Voice reference is immutable'; END IF;
 IF OLD.retired_at IS NOT NULL AND NEW.retired_at IS DISTINCT FROM OLD.retired_at THEN RAISE EXCEPTION 'Voice withdrawal is final'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER personal_voice_immutable BEFORE UPDATE OR DELETE ON personal_voices FOR EACH ROW EXECUTE FUNCTION immutable_personal_voice();
