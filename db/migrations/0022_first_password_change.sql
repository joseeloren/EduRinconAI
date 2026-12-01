ALTER TABLE users ADD COLUMN must_change_password boolean NOT NULL DEFAULT false;
-- Existing students who have already changed their password keep their access.
UPDATE users SET must_change_password=true WHERE role='STUDENT' AND session_version=0;
