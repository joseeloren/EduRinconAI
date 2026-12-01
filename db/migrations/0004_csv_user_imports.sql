CREATE TABLE IF NOT EXISTS csv_user_imports (
    id uuid PRIMARY KEY,
    actor_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    centre_id uuid NOT NULL REFERENCES centres(id) ON DELETE RESTRICT,
    digest varchar(64) NOT NULL,
    approved boolean NOT NULL,
    row_count integer NOT NULL CHECK (row_count BETWEEN 1 AND 100),
    created_at timestamp NOT NULL DEFAULT now()
);
