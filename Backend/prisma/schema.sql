-- Incubyte Event Ticket Booking System
-- Database: PostgreSQL

-- =========================================
-- 1. USERS
-- =========================================

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'user',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT users_name_not_empty
        CHECK (LENGTH(TRIM(name)) > 0),

    CONSTRAINT users_email_not_empty
        CHECK (LENGTH(TRIM(email)) > 0),

    CONSTRAINT users_role_check
        CHECK (role IN ('user', 'admin', 'event_staff'))
);

-- Case-insensitive email uniqueness
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique
    ON users (LOWER(email));


-- =========================================
-- 2. EVENTS
-- =========================================

CREATE TABLE IF NOT EXISTS events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(200) NOT NULL,
    venue VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    event_start TIMESTAMPTZ NOT NULL,
    google_maps_url VARCHAR(1000),
    gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    ticket_price NUMERIC(12, 2) NOT NULL,
    available_seats INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT events_name_not_empty
        CHECK (LENGTH(TRIM(name)) > 0),

    CONSTRAINT events_venue_not_empty
        CHECK (LENGTH(TRIM(venue)) > 0),

    CONSTRAINT events_category_not_empty
        CHECK (LENGTH(TRIM(category)) > 0),

    CONSTRAINT events_ticket_price_non_negative
        CHECK (ticket_price >= 0),

    CONSTRAINT events_available_seats_non_negative
        CHECK (available_seats >= 0),

    CONSTRAINT events_gst_rate_range
        CHECK (gst_rate >= 0 AND gst_rate <= 100),

    CONSTRAINT events_currency_inr
        CHECK (currency = 'INR')
);

CREATE INDEX IF NOT EXISTS events_start_index
    ON events (event_start);

CREATE INDEX IF NOT EXISTS events_category_index
    ON events (category);

CREATE INDEX IF NOT EXISTS events_ticket_price_index
    ON events (ticket_price);


-- =========================================
-- 3. TICKET CLASSES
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


-- =========================================
-- 4. BOOKINGS
-- =========================================

CREATE TABLE IF NOT EXISTS bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL,
    event_id UUID NOT NULL,
    ticket_class_id UUID,
    ticket_class_name VARCHAR(100) NOT NULL DEFAULT 'General',

    tickets INTEGER NOT NULL,
    unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
    base_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
    gst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    total_price NUMERIC(12, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',

    status VARCHAR(20) NOT NULL DEFAULT 'confirmed',
    check_in_status VARCHAR(20) NOT NULL DEFAULT 'not_checked_in',
    checked_in_at TIMESTAMPTZ,
    checked_in_by UUID,

    booked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT bookings_user_fk
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE RESTRICT,

    CONSTRAINT bookings_event_fk
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON DELETE RESTRICT,

    CONSTRAINT bookings_ticket_class_fk
        FOREIGN KEY (ticket_class_id)
        REFERENCES ticket_classes(id)
        ON DELETE RESTRICT,

    CONSTRAINT bookings_checked_in_by_fk
        FOREIGN KEY (checked_in_by)
        REFERENCES users(id)
        ON DELETE SET NULL,

    CONSTRAINT bookings_tickets_positive
        CHECK (tickets > 0),

    CONSTRAINT bookings_unit_price_non_negative
        CHECK (unit_price >= 0),

    CONSTRAINT bookings_base_amount_non_negative
        CHECK (base_amount >= 0),

    CONSTRAINT bookings_gst_rate_range
        CHECK (gst_rate >= 0 AND gst_rate <= 100),

    CONSTRAINT bookings_gst_amount_non_negative
        CHECK (gst_amount >= 0),

    CONSTRAINT bookings_total_price_non_negative
        CHECK (total_price >= 0),

    CONSTRAINT bookings_currency_inr
        CHECK (currency = 'INR'),

    CONSTRAINT bookings_status_check
        CHECK (status IN ('confirmed', 'cancelled')),

    CONSTRAINT bookings_check_in_status_check
        CHECK (check_in_status IN ('not_checked_in', 'checked_in')),

    CONSTRAINT bookings_check_in_consistency_check
        CHECK (
            (check_in_status = 'not_checked_in' AND checked_in_at IS NULL AND checked_in_by IS NULL)
            OR (check_in_status = 'checked_in' AND checked_in_at IS NOT NULL)
        ),

    CONSTRAINT bookings_cancelled_cannot_check_in
        CHECK (NOT (status = 'cancelled' AND check_in_status = 'checked_in'))
);

CREATE INDEX IF NOT EXISTS bookings_user_index
    ON bookings (user_id);

CREATE INDEX IF NOT EXISTS bookings_event_index
    ON bookings (event_id);

CREATE INDEX IF NOT EXISTS bookings_ticket_class_index
    ON bookings (ticket_class_id);

CREATE INDEX IF NOT EXISTS bookings_user_date_index
    ON bookings (user_id, booked_at DESC);

CREATE INDEX IF NOT EXISTS bookings_event_status_index
    ON bookings (event_id, status);


-- =========================================
-- 5. EVENT IMAGES
-- =========================================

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


-- =========================================
-- 6. EVENT STAFF ASSIGNMENTS
-- =========================================

CREATE TABLE IF NOT EXISTS event_staff_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL,
    event_id UUID NOT NULL,
    assigned_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT event_staff_assignments_staff_fk
        FOREIGN KEY (staff_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT event_staff_assignments_event_fk
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON DELETE CASCADE,

    CONSTRAINT event_staff_assignments_assigned_by_fk
        FOREIGN KEY (assigned_by)
        REFERENCES users(id)
        ON DELETE SET NULL,

    CONSTRAINT event_staff_assignments_unique_staff_event
        UNIQUE (staff_id, event_id)
);

CREATE INDEX IF NOT EXISTS event_staff_assignments_staff_index
    ON event_staff_assignments (staff_id);

CREATE INDEX IF NOT EXISTS event_staff_assignments_event_index
    ON event_staff_assignments (event_id);

CREATE INDEX IF NOT EXISTS bookings_event_checkin_index
    ON bookings (event_id, check_in_status);

CREATE OR REPLACE FUNCTION enforce_event_staff_assignment_roles()
RETURNS TRIGGER AS $$
DECLARE
    staff_role VARCHAR(20);
    assigner_role VARCHAR(20);
BEGIN
    IF TG_OP = 'INSERT' OR NEW.staff_id IS DISTINCT FROM OLD.staff_id THEN
        SELECT role INTO staff_role FROM users WHERE id = NEW.staff_id;
        IF staff_role IS DISTINCT FROM 'event_staff' THEN
            RAISE EXCEPTION 'Assigned staff_id must reference a user with role event_staff'
                USING ERRCODE = '23514', CONSTRAINT = 'event_staff_assignments_staff_role_check';
        END IF;
    END IF;

    IF NEW.assigned_by IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.assigned_by IS DISTINCT FROM OLD.assigned_by) THEN
        SELECT role INTO assigner_role FROM users WHERE id = NEW.assigned_by;
        IF assigner_role IS DISTINCT FROM 'admin' THEN
            RAISE EXCEPTION 'assigned_by must reference a user with role admin'
                USING ERRCODE = '23514', CONSTRAINT = 'event_staff_assignments_assigned_by_role_check';
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS event_staff_assignments_role_trigger ON event_staff_assignments;
CREATE TRIGGER event_staff_assignments_role_trigger
    BEFORE INSERT OR UPDATE ON event_staff_assignments
    FOR EACH ROW
    EXECUTE FUNCTION enforce_event_staff_assignment_roles();


-- =========================================
-- 7. INDIVIDUAL TICKETS & TRANSFERS
-- =========================================

CREATE TABLE IF NOT EXISTS tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL,
    event_id UUID NOT NULL,
    original_owner_id UUID NOT NULL,
    current_owner_id UUID NOT NULL,
    seat_number INTEGER NOT NULL,
    qr_version INTEGER NOT NULL DEFAULT 1,
    status VARCHAR(20) NOT NULL DEFAULT 'confirmed',
    check_in_status VARCHAR(20) NOT NULL DEFAULT 'not_checked_in',
    checked_in_at TIMESTAMPTZ,
    checked_in_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT tickets_booking_fk
        FOREIGN KEY (booking_id)
        REFERENCES bookings(id)
        ON DELETE CASCADE,

    CONSTRAINT tickets_event_fk
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON DELETE RESTRICT,

    CONSTRAINT tickets_original_owner_fk
        FOREIGN KEY (original_owner_id)
        REFERENCES users(id)
        ON DELETE RESTRICT,

    CONSTRAINT tickets_current_owner_fk
        FOREIGN KEY (current_owner_id)
        REFERENCES users(id)
        ON DELETE RESTRICT,

    CONSTRAINT tickets_checked_in_by_fk
        FOREIGN KEY (checked_in_by)
        REFERENCES users(id)
        ON DELETE SET NULL,

    CONSTRAINT tickets_seat_number_positive
        CHECK (seat_number > 0),

    CONSTRAINT tickets_qr_version_positive
        CHECK (qr_version >= 1),

    CONSTRAINT tickets_status_check
        CHECK (status IN ('confirmed', 'cancelled')),

    CONSTRAINT tickets_check_in_status_check
        CHECK (check_in_status IN ('not_checked_in', 'checked_in')),

    CONSTRAINT tickets_check_in_consistency_check
        CHECK (
            (check_in_status = 'not_checked_in' AND checked_in_at IS NULL AND checked_in_by IS NULL)
            OR (check_in_status = 'checked_in' AND checked_in_at IS NOT NULL)
        ),

    CONSTRAINT tickets_cancelled_cannot_check_in
        CHECK (NOT (status = 'cancelled' AND check_in_status = 'checked_in')),

    CONSTRAINT tickets_unique_booking_seat
        UNIQUE (booking_id, seat_number)
);

CREATE INDEX IF NOT EXISTS tickets_booking_index
    ON tickets (booking_id);

CREATE INDEX IF NOT EXISTS tickets_current_owner_index
    ON tickets (current_owner_id, created_at DESC);

CREATE INDEX IF NOT EXISTS tickets_event_checkin_index
    ON tickets (event_id, check_in_status);

CREATE OR REPLACE FUNCTION enforce_ticket_booking_limit()
RETURNS TRIGGER AS $$
DECLARE
    max_tickets INTEGER;
    existing_count INTEGER;
BEGIN
    SELECT tickets INTO max_tickets FROM bookings WHERE id = NEW.booking_id;
    IF max_tickets IS NULL THEN
        RAISE EXCEPTION 'Referenced booking does not exist'
            USING ERRCODE = '23503';
    END IF;

    IF NEW.seat_number > max_tickets THEN
        RAISE EXCEPTION 'Ticket seat_number cannot exceed purchased booking ticket count'
            USING ERRCODE = '23514', CONSTRAINT = 'tickets_within_booking_count';
    END IF;

    IF TG_OP = 'INSERT' OR NEW.booking_id IS DISTINCT FROM OLD.booking_id THEN
        SELECT COUNT(*) INTO existing_count
        FROM tickets
        WHERE booking_id = NEW.booking_id;

        IF existing_count >= max_tickets THEN
            RAISE EXCEPTION 'Ticket count for booking cannot exceed purchased booking ticket count'
                USING ERRCODE = '23514', CONSTRAINT = 'tickets_within_booking_count';
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tickets_booking_limit_trigger ON tickets;
CREATE TRIGGER tickets_booking_limit_trigger
    BEFORE INSERT OR UPDATE ON tickets
    FOR EACH ROW
    EXECUTE FUNCTION enforce_ticket_booking_limit();

CREATE TABLE IF NOT EXISTS ticket_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL,
    event_id UUID NOT NULL,
    sender_id UUID NOT NULL,
    recipient_id UUID NOT NULL,
    ticket_count INTEGER NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'accepted',
    transferred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    responded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ticket_transfers_booking_fk
        FOREIGN KEY (booking_id)
        REFERENCES bookings(id)
        ON DELETE RESTRICT,

    CONSTRAINT ticket_transfers_event_fk
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON DELETE RESTRICT,

    CONSTRAINT ticket_transfers_sender_fk
        FOREIGN KEY (sender_id)
        REFERENCES users(id)
        ON DELETE RESTRICT,

    CONSTRAINT ticket_transfers_recipient_fk
        FOREIGN KEY (recipient_id)
        REFERENCES users(id)
        ON DELETE RESTRICT,

    CONSTRAINT ticket_transfers_no_self_transfer
        CHECK (sender_id <> recipient_id),

    CONSTRAINT ticket_transfers_ticket_count_positive
        CHECK (ticket_count > 0),

    CONSTRAINT ticket_transfers_status_check
        CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled'))
);

CREATE INDEX IF NOT EXISTS ticket_transfers_sender_date_index
    ON ticket_transfers (sender_id, transferred_at DESC);

CREATE INDEX IF NOT EXISTS ticket_transfers_recipient_date_index
    ON ticket_transfers (recipient_id, transferred_at DESC);

CREATE INDEX IF NOT EXISTS ticket_transfers_booking_index
    ON ticket_transfers (booking_id);

CREATE TABLE IF NOT EXISTS ticket_transfer_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transfer_id UUID NOT NULL,
    ticket_id UUID NOT NULL,
    previous_qr_version INTEGER NOT NULL,
    new_qr_version INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ticket_transfer_items_transfer_fk
        FOREIGN KEY (transfer_id)
        REFERENCES ticket_transfers(id)
        ON DELETE CASCADE,

    CONSTRAINT ticket_transfer_items_ticket_fk
        FOREIGN KEY (ticket_id)
        REFERENCES tickets(id)
        ON DELETE RESTRICT,

    CONSTRAINT ticket_transfer_items_qr_version_progress
        CHECK (new_qr_version >= previous_qr_version),

    CONSTRAINT ticket_transfer_items_unique_transfer_ticket
        UNIQUE (transfer_id, ticket_id)
);

CREATE INDEX IF NOT EXISTS ticket_transfer_items_transfer_index
    ON ticket_transfer_items (transfer_id);

CREATE INDEX IF NOT EXISTS ticket_transfer_items_ticket_index
    ON ticket_transfer_items (ticket_id, created_at DESC);
