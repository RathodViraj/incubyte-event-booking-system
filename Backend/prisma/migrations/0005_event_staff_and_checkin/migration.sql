-- Module 15: Event Staff Role, Event Assignments, and Booking Ticket Check-In

-- 1. Allow 'event_staff' role in users table
ALTER TABLE users
    DROP CONSTRAINT IF EXISTS users_role_check;

ALTER TABLE users
    ADD CONSTRAINT users_role_check
    CHECK (role IN ('user', 'admin', 'event_staff'));

-- 2. Event Staff Assignments table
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

-- 3. Ticket Check-In columns & constraints on bookings
ALTER TABLE bookings
    ADD COLUMN IF NOT EXISTS check_in_status VARCHAR(20) NOT NULL DEFAULT 'not_checked_in',
    ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS checked_in_by UUID;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'bookings_checked_in_by_fk'
    ) THEN
        ALTER TABLE bookings
            ADD CONSTRAINT bookings_checked_in_by_fk
            FOREIGN KEY (checked_in_by)
            REFERENCES users(id)
            ON DELETE SET NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'bookings_check_in_status_check'
    ) THEN
        ALTER TABLE bookings
            ADD CONSTRAINT bookings_check_in_status_check
            CHECK (check_in_status IN ('not_checked_in', 'checked_in'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'bookings_check_in_consistency_check'
    ) THEN
        ALTER TABLE bookings
            ADD CONSTRAINT bookings_check_in_consistency_check
            CHECK (
                (check_in_status = 'not_checked_in' AND checked_in_at IS NULL AND checked_in_by IS NULL)
                OR (check_in_status = 'checked_in' AND checked_in_at IS NOT NULL)
            );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'bookings_cancelled_cannot_check_in'
    ) THEN
        ALTER TABLE bookings
            ADD CONSTRAINT bookings_cancelled_cannot_check_in
            CHECK (NOT (status = 'cancelled' AND check_in_status = 'checked_in'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS bookings_event_checkin_index
    ON bookings (event_id, check_in_status);
