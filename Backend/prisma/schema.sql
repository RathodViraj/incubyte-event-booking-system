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
        CHECK (role IN ('user', 'admin'))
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
        CHECK (available_seats >= 0)
);

CREATE INDEX IF NOT EXISTS events_start_index
    ON events (event_start);

CREATE INDEX IF NOT EXISTS events_category_index
    ON events (category);

CREATE INDEX IF NOT EXISTS events_ticket_price_index
    ON events (ticket_price);


-- =========================================
-- 3. BOOKINGS
-- =========================================

CREATE TABLE IF NOT EXISTS bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL,
    event_id UUID NOT NULL,

    tickets INTEGER NOT NULL,
    total_price NUMERIC(12, 2) NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'confirmed',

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

    CONSTRAINT bookings_tickets_positive
        CHECK (tickets > 0),

    CONSTRAINT bookings_total_price_non_negative
        CHECK (total_price >= 0),

    CONSTRAINT bookings_status_check
        CHECK (status IN ('confirmed', 'cancelled'))
);

CREATE INDEX IF NOT EXISTS bookings_user_index
    ON bookings (user_id);

CREATE INDEX IF NOT EXISTS bookings_event_index
    ON bookings (event_id);

CREATE INDEX IF NOT EXISTS bookings_user_date_index
    ON bookings (user_id, booked_at DESC);

CREATE INDEX IF NOT EXISTS bookings_event_status_index
    ON bookings (event_id, status);
