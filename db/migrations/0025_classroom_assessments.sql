CREATE TABLE classroom_assessments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id uuid NOT NULL REFERENCES student_groups(id) ON DELETE RESTRICT,
    topic text NOT NULL CHECK (topic IN ('middleware','layers','errors','logs')),
    revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
    post_open boolean NOT NULL DEFAULT false,
    post_closed boolean NOT NULL DEFAULT false CHECK (NOT post_closed OR post_open),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (group_id, topic, revision)
);

CREATE TABLE classroom_assessment_responses (
    assessment_id uuid NOT NULL REFERENCES classroom_assessments(id) ON DELETE RESTRICT,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    participant_role text NOT NULL CHECK (participant_role IN ('STUDENT','TEACHER')),
    phase text NOT NULL CHECK (phase IN ('pre','post')),
    answers jsonb NOT NULL,
    score integer CHECK (score BETWEEN 0 AND 3),
    comparison text,
    comment text NOT NULL DEFAULT '' CHECK (char_length(comment) <= 2000),
    submitted_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (assessment_id, user_id, phase)
);
