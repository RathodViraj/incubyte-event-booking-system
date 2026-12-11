-- Module 11: Ticket Classes, GST Calculation, Google Maps URL, and INR Currency

-- =========================================
-- 1. EVENTS: Google Maps URL, GST Rate, INR
-- =========================================

ALTER TABLE events
    ADD COLUMN IF NOT EXISTS google_maps_url VARCHAR(1000),
    ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS currency VARCHAR(10) NOT NULL DEFAULT 'INR';

ALTER TABLE events
    DROP CONSTRAINT IF EXISTS events_gst_rate_range,
    ADD CONSTRAINT events_gst_rate_range
        CHECK (gst_rate >= 0 AND gst_rate <= 100);

ALTER TABLE events
    DROP CONSTRAINT IF EXISTS events_currency_inr,
    ADD CONSTRAINT events_currency_inr
        CHECK (currency = 'INR');

-- =========================================
-- 2. TICKET CLASSES
-- =========================================

CREATE TABLE IF NOT EXISTS ticket_classes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL,
    name VARCHAR(100) NOT NULL,
    price NUMERIC(12, 2) NOT NULL,
    available_seats INTEGER NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ticket_classes_event_fk
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON DELETE CASCADE,

    CONSTRAINT ticket_classes_name_not_empty
        CHECK (LENGTH(TRIM(name)) > 0),

    CONSTRAINT ticket_classes_price_non_negative
        CHECK (price >= 0),

    CONSTRAINT ticket_classes_available_seats_non_negative
        CHECK (available_seats >= 0),

    CONSTRAINT ticket_classes_currency_inr
        CHECK (currency = 'INR')
);

CREATE UNIQUE INDEX IF NOT EXISTS ticket_classes_event_name_unique
    ON ticket_classes (event_id, LOWER(name));

CREATE INDEX IF NOT EXISTS ticket_classes_event_index
    ON ticket_classes (event_id);

CREATE OR REPLACE FUNCTION enforce_ticket_class_limit()
RETURNS TRIGGER AS $$
DECLARE
    class_count INTEGER;
BEGIN
    IF TG_OP = 'INSERT' OR NEW.event_id <> OLD.event_id THEN
        SELECT COUNT(*) INTO class_count
        FROM ticket_classes
        WHERE event_id = NEW.event_id;

        IF class_count >= 10 THEN
            RAISE EXCEPTION 'An event cannot have more than 10 ticket classes'
                USING ERRCODE = '23514', CONSTRAINT = 'ticket_classes_max_10_per_event';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS ticket_classes_limit_trigger ON ticket_classes;
CREATE TRIGGER ticket_classes_limit_trigger
    BEFORE INSERT OR UPDATE ON ticket_classes
    FOR EACH ROW
    EXECUTE FUNCTION enforce_ticket_class_limit();

-- Backfill a default 'General' ticket class for any pre-existing events
INSERT INTO ticket_classes (event_id, name, price, available_seats, currency)
SELECT e.id, 'General', e.ticket_price, e.available_seats, 'INR'
FROM events e
WHERE NOT EXISTS (
    SELECT 1 FROM ticket_classes tc WHERE tc.event_id = e.id
);

-- =========================================
-- 3. BOOKINGS: Ticket Class & GST Snapshot
-- =========================================

ALTER TABLE bookings
    ADD COLUMN IF NOT EXISTS ticket_class_id UUID,
    ADD COLUMN IF NOT EXISTS ticket_class_name VARCHAR(100) NOT NULL DEFAULT 'General',
    ADD COLUMN IF NOT EXISTS unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS base_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS gst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS currency VARCHAR(10) NOT NULL DEFAULT 'INR';

ALTER TABLE bookings
    DROP CONSTRAINT IF EXISTS bookings_ticket_class_fk,
    ADD CONSTRAINT bookings_ticket_class_fk
        FOREIGN KEY (ticket_class_id)
        REFERENCES ticket_classes(id)
        ON DELETE RESTRICT;

ALTER TABLE bookings
    DROP CONSTRAINT IF EXISTS bookings_unit_price_non_negative,
    ADD CONSTRAINT bookings_unit_price_non_negative
        CHECK (unit_price >= 0);

ALTER TABLE bookings
    DROP CONSTRAINT IF EXISTS bookings_base_amount_non_negative,
    ADD CONSTRAINT bookings_base_amount_non_negative
        CHECK (base_amount >= 0);

ALTER TABLE bookings
    DROP CONSTRAINT IF EXISTS bookings_gst_rate_range,
    ADD CONSTRAINT bookings_gst_rate_range
        CHECK (gst_rate >= 0 AND gst_rate <= 100);

ALTER TABLE bookings
    DROP CONSTRAINT IF EXISTS bookings_gst_amount_non_negative,
    ADD CONSTRAINT bookings_gst_amount_non_negative
        CHECK (gst_amount >= 0);

ALTER TABLE bookings
    DROP CONSTRAINT IF EXISTS bookings_currency_inr,
    ADD CONSTRAINT bookings_currency_inr
        CHECK (currency = 'INR');

CREATE INDEX IF NOT EXISTS bookings_ticket_class_index
    ON bookings (ticket_class_id);

-- Backfill any pre-existing bookings with their event's default ticket class
UPDATE bookings b
SET
    ticket_class_id = tc.id,
    ticket_class_name = tc.name,
    unit_price = tc.price,
    base_amount = b.total_price,
    gst_rate = 0,
    gst_amount = 0,
    currency = 'INR'
FROM ticket_classes tc
WHERE tc.event_id = b.event_id
  AND b.ticket_class_id IS NULL;
