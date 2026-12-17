-- Campus Event Hub : fresh install (includes migration.sql + migration_v2.sql + migration_v3.sql)
-- Run in psql:  psql -U postgres -f database/schema.sql
-- Existing database? Run migration.sql, migration_v2.sql, migration_v3.sql in order instead.

-- CREATE DATABASE campus_event;

-- \c campus_event;

CREATE TABLE IF NOT EXISTS users (
    id         SERIAL PRIMARY KEY,
    name       VARCHAR(150) NOT NULL,
    email      VARCHAR(255) NOT NULL UNIQUE,
    password   TEXT NOT NULL,
    role       VARCHAR(20) NOT NULL DEFAULT 'student'
               CONSTRAINT users_role_check CHECK (role IN ('student', 'staff', 'admin')),
    department VARCHAR(150),
    is_active  BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
    id         SERIAL PRIMARY KEY,
    name       VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS events (
    id                SERIAL PRIMARY KEY,
    title             VARCHAR(255) NOT NULL,
    description       TEXT,
    category          VARCHAR(100)
                      CONSTRAINT events_category_fkey REFERENCES categories(name)
                      ON UPDATE CASCADE ON DELETE SET NULL,
    date              DATE,
    start_time        TIME,
    end_time          TIME,
    registration_deadline DATE,
    capacity          INTEGER CONSTRAINT events_capacity_check CHECK (capacity IS NULL OR capacity > 0),
    organizer         VARCHAR(150),
    registration_open BOOLEAN NOT NULL DEFAULT TRUE,
    venue             VARCHAR(255),
    registration_link TEXT,
    poster_url        TEXT,
    status            VARCHAR(20) NOT NULL DEFAULT 'published'
                      CHECK (status IN ('draft', 'published', 'archived')),
    featured          BOOLEAN NOT NULL DEFAULT FALSE,
    created_by        INTEGER REFERENCES users(id) ON DELETE SET NULL,
    approval_status   VARCHAR(20) NOT NULL DEFAULT 'approved'
                      CONSTRAINT events_approval_status_check
                      CHECK (approval_status IN ('draft', 'pending', 'approved', 'rejected')),
    rejection_reason  TEXT,
    reviewed_by       INTEGER REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at       TIMESTAMP,
    created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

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

CREATE TABLE IF NOT EXISTS feedback (
    id         SERIAL PRIMARY KEY,
    event_id   INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id    INTEGER NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
    rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment    TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (event_id, user_id)
);

INSERT INTO categories (name) VALUES
    ('Technology'), ('Cultural'), ('Sports'), ('Workshop'),
    ('Seminar'), ('Hackathon'), ('Academic')
ON CONFLICT (name) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_feedback_event ON feedback (event_id);
CREATE INDEX IF NOT EXISTS idx_events_status_date ON events (status, date);
CREATE INDEX IF NOT EXISTS idx_events_category    ON events (category);
CREATE INDEX IF NOT EXISTS idx_events_created_by  ON events (created_by);
CREATE INDEX IF NOT EXISTS idx_events_approval    ON events (approval_status);
CREATE INDEX IF NOT EXISTS idx_registrations_user  ON registrations (user_id);
CREATE INDEX IF NOT EXISTS idx_registrations_event ON registrations (event_id);
