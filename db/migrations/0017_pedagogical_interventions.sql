CREATE TABLE pedagogical_interventions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 release_id uuid NOT NULL REFERENCES analytics_releases(id) ON DELETE RESTRICT,
 cell_id text NOT NULL CHECK (cell_id ~ '^[a-f0-9]{24}$'),
 rule text NOT NULL CHECK (rule IN ('usefulness','understanding','autonomy','satisfaction','achievement')),
 policy text NOT NULL CHECK (policy='perceived-help-patterns-v1'),
 revision integer NOT NULL CHECK (revision>0),
 state text NOT NULL CHECK (state IN ('reviewing','action','dismissed','resolved')),
 note text NOT NULL CHECK (length(btrim(note)) BETWEEN 8 AND 2000),
 actor_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT pedagogical_intervention_revision UNIQUE(release_id,cell_id,rule,revision)
);
CREATE FUNCTION protect_pedagogical_intervention() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 RAISE EXCEPTION 'Pedagogical intervention history is immutable';
END; $$;
CREATE TRIGGER pedagogical_interventions_immutable BEFORE UPDATE OR DELETE ON pedagogical_interventions
 FOR EACH ROW EXECUTE FUNCTION protect_pedagogical_intervention();
