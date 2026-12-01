CREATE TABLE IF NOT EXISTS professional_families (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(120) NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS training_cycles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), family_id uuid NOT NULL REFERENCES professional_families(id) ON DELETE RESTRICT, name varchar(120) NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS cycles_family_name_unique ON training_cycles(family_id,name);
ALTER TABLE courses ADD COLUMN IF NOT EXISTS cycle_id uuid REFERENCES training_cycles(id) ON DELETE RESTRICT;
CREATE TABLE IF NOT EXISTS academic_periods (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), centre_id uuid NOT NULL REFERENCES centres(id) ON DELETE RESTRICT, name varchar(120) NOT NULL, starts_on date NOT NULL, ends_on date NOT NULL, CHECK (starts_on <= ends_on));
CREATE UNIQUE INDEX IF NOT EXISTS periods_centre_name_unique ON academic_periods(centre_id,name);
CREATE TABLE IF NOT EXISTS curricular_modules (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_id uuid NOT NULL REFERENCES courses(id) ON DELETE RESTRICT, name varchar(120) NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS modules_course_name_unique ON curricular_modules(course_id,name);
CREATE TABLE IF NOT EXISTS academic_activities (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), module_id uuid NOT NULL REFERENCES curricular_modules(id) ON DELETE RESTRICT, period_id uuid NOT NULL REFERENCES academic_periods(id) ON DELETE RESTRICT, created_by_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT, name varchar(120) NOT NULL);
ALTER TABLE assistants ADD COLUMN IF NOT EXISTS course_id uuid REFERENCES courses(id) ON DELETE RESTRICT, ADD COLUMN IF NOT EXISTS activity_id uuid REFERENCES academic_activities(id) ON DELETE RESTRICT;
ALTER TABLE student_groups ADD COLUMN IF NOT EXISTS centre_id uuid REFERENCES centres(id) ON DELETE RESTRICT, ADD COLUMN IF NOT EXISTS course_id uuid REFERENCES courses(id) ON DELETE RESTRICT, ADD COLUMN IF NOT EXISTS period_id uuid REFERENCES academic_periods(id) ON DELETE RESTRICT, ADD COLUMN IF NOT EXISTS created_by_id uuid REFERENCES users(id) ON DELETE RESTRICT, ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS groups_centre_idx ON student_groups(centre_id);
CREATE INDEX IF NOT EXISTS group_members_user_idx ON student_group_members(user_id);
CREATE INDEX IF NOT EXISTS group_assistants_assistant_idx ON assistant_group_access(assistant_id);
-- Existing groups remain inactive and unclassified. No inferred academic relationships.
