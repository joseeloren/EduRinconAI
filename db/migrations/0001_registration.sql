CREATE TABLE IF NOT EXISTS centres (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(120) NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS courses (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), centre_id uuid NOT NULL REFERENCES centres(id) ON DELETE RESTRICT, name varchar(120) NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS courses_centre_name_unique ON courses (centre_id, name);
ALTER TABLE users ADD COLUMN IF NOT EXISTS username varchar(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS approval_status varchar(20) NOT NULL DEFAULT 'PENDING';
ALTER TABLE users ADD COLUMN IF NOT EXISTS centre_id uuid REFERENCES centres(id) ON DELETE RESTRICT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS course_id uuid REFERENCES courses(id) ON DELETE RESTRICT;
-- Preserve existing accounts, with collision-free login names visible to the administrator.
UPDATE users SET username = 'usuario_' || replace(id::text, '-', '') WHERE username IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users (username);
