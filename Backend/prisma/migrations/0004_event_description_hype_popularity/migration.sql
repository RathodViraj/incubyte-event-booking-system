-- Module 14: Event Description, Hype System and Booking Popularity Indicators

ALTER TABLE events
    ADD COLUMN IF NOT EXISTS description VARCHAR(500);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'events_description_length_check'
    ) THEN
        ALTER TABLE events
            ADD CONSTRAINT events_description_length_check
            CHECK (description IS NULL OR LENGTH(description) <= 500);
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS event_hypes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL,
    user_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT event_hypes_event_fk
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON DELETE CASCADE,

    CONSTRAINT event_hypes_user_fk
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT event_hypes_unique_user_event
        UNIQUE (event_id, user_id)
);

CREATE INDEX IF NOT EXISTS event_hypes_event_created_index
    ON event_hypes (event_id, created_at DESC);

CREATE INDEX IF NOT EXISTS event_hypes_user_created_index
    ON event_hypes (user_id, created_at DESC);
