CREATE TABLE assistant_reviewers (
    assistant_id uuid NOT NULL REFERENCES assistants(id) ON DELETE CASCADE,
    teacher_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    granted_by_id uuid NOT NULL REFERENCES users(id),
    granted_at timestamp NOT NULL DEFAULT now(),
    PRIMARY KEY (assistant_id, teacher_id)
);
CREATE INDEX assistant_reviewers_teacher_idx ON assistant_reviewers (teacher_id, assistant_id);
