-- Campus Event Hub : migration v3
-- Adds: categories table, event time/deadline/capacity/organizer/registration switch,
--       'draft' approval state (explicit "submit for approval"), feedback & ratings.
-- Run AFTER migration.sql and migration_v2.sql. Safe to run more than once.
-- Nothing is dropped or reset; existing users, events and registrations are kept.
-- In pgAdmin: Query Tool on the campus_event database -> paste -> Execute.

BEGIN;

-- 1. CATEGORIES ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
    id         SERIAL PRIMARY KEY,
    name       VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- tidy the free-text categories that already exist, then turn them into rows
UPDATE events SET category = TRIM(category) WHERE category IS NOT NULL AND category <> TRIM(category);
UPDATE events SET category = NULL WHERE category = '';

INSERT INTO categories (name)
SELECT DISTINCT category FROM events WHERE category IS NOT NULL
ON CONFLICT (name) DO NOTHING;

-- a starter list (ignored if the names already exist)
INSERT INTO categories (name) VALUES
    ('Technology'), ('Cultural'), ('Sports'), ('Workshop'),
    ('Seminar'), ('Hackathon'), ('Academic')
ON CONFLICT (name) DO NOTHING;

-- events.category keeps working as plain text, now protected by a foreign key.
-- Renaming a category updates its events; deleting one leaves them uncategorised.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'events_category_fkey') THEN
        ALTER TABLE events
        ADD CONSTRAINT events_category_fkey
        FOREIGN KEY (category) REFERENCES categories(name)
        ON UPDATE CASCADE ON DELETE SET NULL;
    END IF;
END $$;

-- 2. EVENTS: new columns ----------------------------------------------------------
ALTER TABLE events ADD COLUMN IF NOT EXISTS start_time TIME;
ALTER TABLE events ADD COLUMN IF NOT EXISTS end_time TIME;
ALTER TABLE events ADD COLUMN IF NOT EXISTS registration_deadline DATE;
ALTER TABLE events ADD COLUMN IF NOT EXISTS capacity INTEGER;
ALTER TABLE events ADD COLUMN IF NOT EXISTS organizer VARCHAR(150);
ALTER TABLE events ADD COLUMN IF NOT EXISTS registration_open BOOLEAN NOT NULL DEFAULT TRUE;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'events_capacity_check') THEN
        ALTER TABLE events ADD CONSTRAINT events_capacity_check
        CHECK (capacity IS NULL OR capacity > 0);
    END IF;
END $$;

-- 3. APPROVAL: add 'draft' (= saved by staff but not yet submitted) ---------------
ALTER TABLE events DROP CONSTRAINT IF EXISTS events_approval_status_check;
ALTER TABLE events ADD CONSTRAINT events_approval_status_check
    CHECK (approval_status IN ('draft', 'pending', 'approved', 'rejected'));

-- 4. FEEDBACK & RATINGS ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS feedback (
    id         SERIAL PRIMARY KEY,
    event_id   INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id    INTEGER NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
    rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment    TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (event_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_feedback_event ON feedback (event_id);

COMMIT;
