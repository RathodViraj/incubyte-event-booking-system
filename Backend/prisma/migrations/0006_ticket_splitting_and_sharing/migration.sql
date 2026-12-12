-- Module 16: Ticket Splitting and Sharing

-- 1. Individual tickets table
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

-- Backfill individual ticket rows for any existing bookings
INSERT INTO tickets (
    booking_id,
    event_id,
    original_owner_id,
    current_owner_id,
    seat_number,
    status,
    check_in_status,
    checked_in_at,
    checked_in_by,
    created_at,
    updated_at
)
SELECT
    b.id,
    b.event_id,
    b.user_id,
    b.user_id,
    gs.seat_num,
    b.status,
    b.check_in_status,
    b.checked_in_at,
    b.checked_in_by,
    b.booked_at,
    b.updated_at
FROM bookings b
CROSS JOIN LATERAL generate_series(1, b.tickets) AS gs(seat_num)
ON CONFLICT (booking_id, seat_number) DO NOTHING;

-- 2. Ticket transfers audit table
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

-- 3. Ticket transfer items table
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
