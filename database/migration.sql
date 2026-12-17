-- Campus Event Hub : upgrade an EXISTING campus_event database
-- Safe to run more than once.
-- In pgAdmin: open Query Tool on the campus_event database, paste, run.
-- In psql:    psql -U postgres -d campus_event -f database/migration.sql

CREATE TABLE IF NOT EXISTS users (
    id         SERIAL PRIMARY KEY,
    name       VARCHAR(150) NOT NULL,
    email      VARCHAR(255) NOT NULL UNIQUE,
    password   TEXT NOT NULL,
    role       VARCHAR(20) NOT NULL DEFAULT 'student'
               CHECK (role IN ('student', 'admin')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE events ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'published';
ALTER TABLE events ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE events ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'events_status_check') THEN
        ALTER TABLE events
        ADD CONSTRAINT events_status_check
        CHECK (status IN ('draft', 'published', 'archived'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_events_status_date ON events (status, date);
CREATE INDEX IF NOT EXISTS idx_events_category    ON events (category);
