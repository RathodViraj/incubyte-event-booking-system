-- Module 12: Event Image Upload and Management

CREATE TABLE IF NOT EXISTS event_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL,
    storage_key VARCHAR(500) NOT NULL UNIQUE,
    original_filename VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    size_bytes INTEGER NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT event_images_event_fk
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON DELETE CASCADE,

    CONSTRAINT event_images_storage_key_not_empty
        CHECK (LENGTH(TRIM(storage_key)) > 0),

    CONSTRAINT event_images_mime_type_check
        CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),

    CONSTRAINT event_images_size_limit_check
        CHECK (size_bytes > 0 AND size_bytes <= 10485760),

    CONSTRAINT event_images_sort_order_non_negative
        CHECK (sort_order >= 0)
);

CREATE INDEX IF NOT EXISTS event_images_event_order_index
    ON event_images (event_id, sort_order);

CREATE UNIQUE INDEX IF NOT EXISTS event_images_one_primary_per_event
    ON event_images (event_id)
    WHERE is_primary = TRUE;

CREATE OR REPLACE FUNCTION enforce_event_image_limit()
RETURNS TRIGGER AS $$
DECLARE
    image_count INTEGER;
BEGIN
    IF TG_OP = 'INSERT' OR NEW.event_id <> OLD.event_id THEN
        SELECT COUNT(*) INTO image_count
        FROM event_images
        WHERE event_id = NEW.event_id;

        IF image_count >= 3 THEN
            RAISE EXCEPTION 'An event cannot have more than 3 images'
                USING ERRCODE = '23514', CONSTRAINT = 'event_images_max_3_per_event';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS event_images_limit_trigger ON event_images;
CREATE TRIGGER event_images_limit_trigger
    BEFORE INSERT OR UPDATE ON event_images
    FOR EACH ROW
    EXECUTE FUNCTION enforce_event_image_limit();
