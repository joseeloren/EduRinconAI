CREATE TABLE pedagogical_threshold_profiles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 centre_id uuid NOT NULL REFERENCES centres(id) ON DELETE RESTRICT,
 revision integer NOT NULL CHECK (revision>0),
 thresholds jsonb NOT NULL CHECK (jsonb_typeof(thresholds)='object'),
 note text NOT NULL CHECK (length(btrim(note)) BETWEEN 8 AND 2000),
 actor_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT pedagogical_threshold_revision UNIQUE(centre_id,revision)
);
CREATE TRIGGER pedagogical_thresholds_immutable BEFORE UPDATE OR DELETE ON pedagogical_threshold_profiles
 FOR EACH ROW EXECUTE FUNCTION protect_pedagogical_intervention();
ALTER TABLE pedagogical_interventions ADD COLUMN profile_id uuid REFERENCES pedagogical_threshold_profiles(id) ON DELETE RESTRICT;
-- Existing decisions were made with exactly these initial constants in 0.1.39/0.1.40.
-- Adding defaults preserves their meaning without changing their identity, state or note.
ALTER TABLE pedagogical_interventions ADD COLUMN thresholds jsonb NOT NULL DEFAULT '{"usefulness":3,"understanding":3,"autonomy":3,"satisfaction":3,"achievement":0.5}'::jsonb;
