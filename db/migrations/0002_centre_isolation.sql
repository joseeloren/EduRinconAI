ALTER TABLE assistants ADD COLUMN IF NOT EXISTS centre_id uuid REFERENCES centres(id) ON DELETE RESTRICT;
ALTER TABLE system_prompts ADD COLUMN IF NOT EXISTS centre_id uuid REFERENCES centres(id) ON DELETE RESTRICT;
-- Only backfill when introducing the scope; reruns must not move resources with their owner.
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM system_settings WHERE key = 'migration_0002_centre_isolation') THEN
        UPDATE assistants a SET centre_id = u.centre_id FROM users u WHERE a.created_by_id = u.id AND a.centre_id IS NULL AND u.centre_id IS NOT NULL;
        UPDATE system_prompts p SET centre_id = u.centre_id FROM users u WHERE p.teacher_id = u.id AND p.centre_id IS NULL AND u.centre_id IS NOT NULL;
        INSERT INTO system_settings (key, value) VALUES ('migration_0002_centre_isolation', 'applied');
    END IF;
END $$;
CREATE INDEX IF NOT EXISTS assistants_centre_id_idx ON assistants(centre_id);
CREATE INDEX IF NOT EXISTS system_prompts_centre_id_idx ON system_prompts(centre_id);
