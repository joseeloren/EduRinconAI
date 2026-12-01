CREATE TABLE IF NOT EXISTS operational_incidents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    title varchar(160) NOT NULL,
    description text NOT NULL,
    status varchar(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'RESOLVED')),
    resolution text,
    created_at timestamp NOT NULL DEFAULT now(),
    resolved_at timestamp
);
CREATE INDEX IF NOT EXISTS operational_incidents_created_at_idx ON operational_incidents(created_at);
