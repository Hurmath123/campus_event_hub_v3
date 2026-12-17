-- Campus Event Hub : migration v2 (roles, approval workflow, registrations)
-- Run AFTER database/migration.sql, on the existing campus_event database.
-- Safe to run more than once. Nothing is dropped except the old users.role
-- CHECK constraint, which is replaced by one that also allows 'staff'.
-- Existing users, events and their data are preserved.

BEGIN;

-- 1. USERS: staff role, department, active flag -------------------------------
ALTER TABLE users ADD COLUMN IF NOT EXISTS department VARCHAR(150);
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

-- Replace any existing CHECK constraint on users that mentions "role".
DO $$
DECLARE c RECORD;
BEGIN
    FOR c IN
        SELECT conname FROM pg_constraint
        WHERE conrelid = 'users'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ILIKE '%role%'
    LOOP
        EXECUTE format('ALTER TABLE users DROP CONSTRAINT %I', c.conname);
    END LOOP;
END $$;

ALTER TABLE users
    ADD CONSTRAINT users_role_check CHECK (role IN ('student', 'staff', 'admin'));

-- 2. EVENTS: ownership + approval (kept separate from Draft/Published/Archived)
ALTER TABLE events ADD COLUMN IF NOT EXISTS created_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE events ADD COLUMN IF NOT EXISTS approval_status VARCHAR(20) NOT NULL DEFAULT 'approved';
ALTER TABLE events ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE events ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP;

-- Existing events become 'approved' (via the column default) so they stay visible.
-- Their created_by stays NULL, which means no staff member owns them (admin only).

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'events_approval_status_check') THEN
        ALTER TABLE events
        ADD CONSTRAINT events_approval_status_check
        CHECK (approval_status IN ('pending', 'approved', 'rejected'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_events_created_by ON events (created_by);
CREATE INDEX IF NOT EXISTS idx_events_approval   ON events (approval_status);

-- 3. REGISTRATIONS ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS registrations (
    id            SERIAL PRIMARY KEY,
    event_id      INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id       INTEGER NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
    status        VARCHAR(20) NOT NULL DEFAULT 'registered'
                  CHECK (status IN ('registered', 'cancelled')),
    registered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    cancelled_at  TIMESTAMP,
    UNIQUE (event_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_registrations_user  ON registrations (user_id);
CREATE INDEX IF NOT EXISTS idx_registrations_event ON registrations (event_id);

COMMIT;
