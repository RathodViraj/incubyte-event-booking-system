# Event Ticket Booking System: ER Diagram & Schema Description

**Database:** PostgreSQL  
**Tables:** 9 (`users`, `events`, `ticket_classes`, `bookings`, `event_images`, `event_staff_assignments`, `tickets`, `ticket_transfers`, `ticket_transfer_items`)

---

## 1. Overview
### Database Design & Constraints

The PostgreSQL schema ([`Backend/prisma/schema.sql`](Backend/prisma/schema.sql) and [`Backend/prisma/schema.prisma`](Backend/prisma/schema.prisma)) defines three core models:

- **User (`users`)**: UUID primary key, non-empty `name` and `email`, case-insensitive unique email index (`users_email_unique` on `LOWER(email)`), `password_hash`, and `role` (`'user'`, `'admin'`, or `'event_staff'`).
- **Event (`events`)**: UUID primary key, unique `event_code`, non-empty `name`, `venue`, and `category`, `event_start` timestamp, optional `google_maps_url`, `gst_rate` (`0`–`100`), `currency = 'INR'`, `ticket_price >= 0`, and `available_seats >= 0`.
- **TicketClass (`ticket_classes`)**: UUID primary key, `event_id` foreign key (`ON DELETE CASCADE`), non-empty name (case-insensitive unique per event), `price >= 0`, `available_seats >= 0`, `currency = 'INR'`, and PostgreSQL trigger enforcing `1`–`10` classes per event.
- **EventStaffAssignment (`event_staff_assignments`)**: UUID primary key, `staff_id` and `event_id` foreign keys (`ON DELETE CASCADE`), `assigned_by` (`ON DELETE SET NULL`), `UNIQUE (staff_id, event_id)`, and PostgreSQL trigger verifying `staff_id` has role `'event_staff'` and `assigned_by` has role `'admin'`.
- **Booking (`bookings`)**: UUID primary key, `user_id`, `event_id`, and optional `ticket_class_id` foreign keys (`ON DELETE RESTRICT`), `ticket_class_name`, `tickets > 0`, `unit_price`, `base_amount`, `gst_rate`, `gst_amount`, `total_price`, `currency = 'INR'`, `booked_at` timestamp, `status` (`'confirmed'` or `'cancelled'`), `check_in_status` (`'not_checked_in'` or `'checked_in'`), `checked_in_at`, and `checked_in_by` (`ON DELETE SET NULL`), with DB check constraints preventing cancelled check-ins and enforcing check-in timestamp consistency.
- **Ticket (`tickets`)**: Individual seat-level ticket records (`booking_id`, `event_id`, `original_owner_id`, `current_owner_id`, `seat_number`, `qr_version`, `status`, `check_in_status`), enforcing `UNIQUE (booking_id, seat_number)` and PostgreSQL trigger `tickets_within_booking_count` so ticket count never exceeds purchased `bookings.tickets`.
- **TicketTransfer & TicketTransferItem (`ticket_transfers`, `ticket_transfer_items`)**: Immutable audit log of ownership transfers (`sender_id <> recipient_id`, `ticket_count > 0`, `status IN ('pending', 'accepted', 'rejected', 'cancelled')`, `UNIQUE (transfer_id, ticket_id)`).

### Safe Event-Deletion Policy

Both `bookings.user_id` and `bookings.event_id` use **`ON DELETE RESTRICT`** (`bookings_user_fk` and `bookings_event_fk`). An event that has any existing bookings (confirmed or cancelled) **cannot be deleted**, preventing orphaned booking records or loss of historical booking/pricing data. Events with no bookings can be deleted safely. In the API layer, attempting to delete an event with existing bookings will return `409 Conflict` with custom error code `40003` (`ERRORS.EVENT_HAS_BOOKINGS`).

## 2. ER Diagram

> Types are written with underscores (e.g. `VARCHAR_100` = `VARCHAR(100)`, `NUMERIC_12_2` = `NUMERIC(12,2)`) because Mermaid does not allow commas/spaces in type names. Every relationship label is the **foreign-key column** that creates it. `|o` on the parent side = the FK is nullable.

```mermaid
erDiagram

    users {
        UUID id PK
        VARCHAR_100 name
        VARCHAR_255 email
        TEXT password_hash
        VARCHAR_20 role
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    events {
        UUID id PK
        VARCHAR_50 event_code UK
        VARCHAR_200 name
        VARCHAR_255 venue
        VARCHAR_100 category
        TIMESTAMPTZ event_start
        VARCHAR_1000 google_maps_url "nullable"
        NUMERIC_5_2 gst_rate
        VARCHAR_10 currency
        NUMERIC_12_2 ticket_price
        INTEGER available_seats
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    ticket_classes {
        UUID id PK
        UUID event_id FK
        VARCHAR_100 name
        NUMERIC_12_2 price
        INTEGER available_seats
        VARCHAR_10 currency
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    bookings {
        UUID id PK
        UUID user_id FK
        UUID event_id FK
        UUID ticket_class_id FK "nullable"
        VARCHAR_100 ticket_class_name
        INTEGER tickets
        NUMERIC_12_2 unit_price
        NUMERIC_12_2 base_amount
        NUMERIC_5_2 gst_rate
        NUMERIC_12_2 gst_amount
        NUMERIC_12_2 total_price
        VARCHAR_10 currency
        VARCHAR_20 status
        VARCHAR_20 check_in_status
        TIMESTAMPTZ checked_in_at "nullable"
        UUID checked_in_by FK "nullable"
        TIMESTAMPTZ booked_at
        TIMESTAMPTZ updated_at
    }

    event_images {
        UUID id PK
        UUID event_id FK
        VARCHAR_500 storage_key UK
        VARCHAR_255 original_filename
        VARCHAR_100 mime_type
        INTEGER size_bytes
        BOOLEAN is_primary
        INTEGER sort_order
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    event_staff_assignments {
        UUID id PK
        UUID staff_id FK
        UUID event_id FK
        UUID assigned_by FK "nullable"
        TIMESTAMPTZ created_at
    }

    tickets {
        UUID id PK
        UUID booking_id FK
        UUID event_id FK
        UUID original_owner_id FK
        UUID current_owner_id FK
        INTEGER seat_number
        INTEGER qr_version
        VARCHAR_20 status
        VARCHAR_20 check_in_status
        TIMESTAMPTZ checked_in_at "nullable"
        UUID checked_in_by FK "nullable"
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    ticket_transfers {
        UUID id PK
        UUID booking_id FK
        UUID event_id FK
        UUID sender_id FK
        UUID recipient_id FK
        INTEGER ticket_count
        VARCHAR_20 status
        TIMESTAMPTZ transferred_at
        TIMESTAMPTZ responded_at "nullable"
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    ticket_transfer_items {
        UUID id PK
        UUID transfer_id FK
        UUID ticket_id FK
        INTEGER previous_qr_version
        INTEGER new_qr_version
        TIMESTAMPTZ created_at
    }

    %% ---------- events ----------
    events ||--o{ ticket_classes : "event_id"
    events ||--o{ event_images : "event_id"
    events ||--o{ bookings : "event_id"
    events ||--o{ event_staff_assignments : "event_id"
    events ||--o{ tickets : "event_id"
    events ||--o{ ticket_transfers : "event_id"

    %% ---------- users ----------
    users ||--o{ bookings : "user_id"
    users |o--o{ bookings : "checked_in_by"
    users ||--o{ event_staff_assignments : "staff_id"
    users |o--o{ event_staff_assignments : "assigned_by"
    users ||--o{ tickets : "original_owner_id"
    users ||--o{ tickets : "current_owner_id"
    users |o--o{ tickets : "checked_in_by"
    users ||--o{ ticket_transfers : "sender_id"
    users ||--o{ ticket_transfers : "recipient_id"

    %% ---------- ticket_classes / bookings / tickets ----------
    ticket_classes |o--o{ bookings : "ticket_class_id"
    bookings ||--o{ tickets : "booking_id"
    bookings ||--o{ ticket_transfers : "booking_id"

    %% ---------- transfers ----------
    ticket_transfers ||--o{ ticket_transfer_items : "transfer_id"
    tickets ||--o{ ticket_transfer_items : "ticket_id"
```

---

## 3. Foreign Key Summary

| # | Child table | Column | → Parent table | ON DELETE | Nullable |
|---|---|---|---|---|---|
| 1 | `ticket_classes` | `event_id` | `events.id` | CASCADE | No |
| 2 | `bookings` | `user_id` | `users.id` | RESTRICT | No |
| 3 | `bookings` | `event_id` | `events.id` | RESTRICT | No |
| 4 | `bookings` | `ticket_class_id` | `ticket_classes.id` | RESTRICT | Yes |
| 5 | `bookings` | `checked_in_by` | `users.id` | SET NULL | Yes |
| 6 | `event_images` | `event_id` | `events.id` | CASCADE | No |
| 7 | `event_staff_assignments` | `staff_id` | `users.id` | CASCADE | No |
| 8 | `event_staff_assignments` | `event_id` | `events.id` | CASCADE | No |
| 9 | `event_staff_assignments` | `assigned_by` | `users.id` | SET NULL | Yes |
| 10 | `tickets` | `booking_id` | `bookings.id` | CASCADE | No |
| 11 | `tickets` | `event_id` | `events.id` | RESTRICT | No |
| 12 | `tickets` | `original_owner_id` | `users.id` | RESTRICT | No |
| 13 | `tickets` | `current_owner_id` | `users.id` | RESTRICT | No |
| 14 | `tickets` | `checked_in_by` | `users.id` | SET NULL | Yes |
| 15 | `ticket_transfers` | `booking_id` | `bookings.id` | RESTRICT | No |
| 16 | `ticket_transfers` | `event_id` | `events.id` | RESTRICT | No |
| 17 | `ticket_transfers` | `sender_id` | `users.id` | RESTRICT | No |
| 18 | `ticket_transfers` | `recipient_id` | `users.id` | RESTRICT | No |
| 19 | `ticket_transfer_items` | `transfer_id` | `ticket_transfers.id` | CASCADE | No |
| 20 | `ticket_transfer_items` | `ticket_id` | `tickets.id` | RESTRICT | No |

---

## 4. Table Descriptions

### 3.1 `users`
Accounts for everyone in the system: customers, admins and event staff.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | UUID | No | `gen_random_uuid()` | **PK** |
| `name` | VARCHAR(100) | No | | Must not be blank |
| `email` | VARCHAR(255) | No | | Must not be blank; unique case-insensitively |
| `password_hash` | TEXT | No | | Hashed password |
| `role` | VARCHAR(20) | No | `'user'` | `user` / `admin` / `event_staff` |
| `created_at` | TIMESTAMPTZ | No | `NOW()` | |
| `updated_at` | TIMESTAMPTZ | No | `NOW()` | |

- **Checks:** `users_name_not_empty`, `users_email_not_empty`, `users_role_check`
- **Indexes:** `users_email_unique`: UNIQUE on `LOWER(email)`

---

### 3.2 `events`
Core event catalogue with venue, schedule, base price, GST and overall seat count.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | UUID | No | `gen_random_uuid()` | **PK** |
| `event_code` | VARCHAR(50) | No | | **UNIQUE** business code |
| `name` | VARCHAR(200) | No | | Must not be blank |
| `venue` | VARCHAR(255) | No | | Must not be blank |
| `category` | VARCHAR(100) | No | | Must not be blank |
| `event_start` | TIMESTAMPTZ | No | | Start date/time |
| `google_maps_url` | VARCHAR(1000) | **Yes** | | Optional map link |
| `gst_rate` | NUMERIC(5,2) | No | `0` | 0 – 100 |
| `currency` | VARCHAR(10) | No | `'INR'` | Only `INR` allowed |
| `ticket_price` | NUMERIC(12,2) | No | | ≥ 0 |
| `available_seats` | INTEGER | No | | ≥ 0 |
| `created_at` | TIMESTAMPTZ | No | `NOW()` | |
| `updated_at` | TIMESTAMPTZ | No | `NOW()` | |

- **Checks:** `events_name_not_empty`, `events_venue_not_empty`, `events_category_not_empty`, `events_ticket_price_non_negative`, `events_available_seats_non_negative`, `events_gst_rate_range`, `events_currency_inr`
- **Indexes:** `events_start_index` (`event_start`), `events_category_index` (`category`), `events_ticket_price_index` (`ticket_price`)

---

### 3.3 `ticket_classes`
Pricing tiers for an event (e.g. General, VIP). Each has its own price and seat pool.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | UUID | No | `gen_random_uuid()` | **PK** |
| `event_id` | UUID | No | | **FK → events.id** (CASCADE) |
| `name` | VARCHAR(100) | No | | Must not be blank |
| `price` | NUMERIC(12,2) | No | | ≥ 0 |
| `available_seats` | INTEGER | No | | ≥ 0 |
| `currency` | VARCHAR(10) | No | `'INR'` | Only `INR` allowed |
| `created_at` | TIMESTAMPTZ | No | `NOW()` | |
| `updated_at` | TIMESTAMPTZ | No | `NOW()` | |

- **Checks:** `ticket_classes_name_not_empty`, `ticket_classes_price_non_negative`, `ticket_classes_available_seats_non_negative`, `ticket_classes_currency_inr`
- **Indexes:** `ticket_classes_event_name_unique`: UNIQUE (`event_id`, `LOWER(name)`); `ticket_classes_event_index` (`event_id`)
- **Trigger:** `ticket_classes_limit_trigger` (BEFORE INSERT/UPDATE → `enforce_ticket_class_limit()`): an event can have **at most 10** ticket classes (checked on insert or when `event_id` changes).

---

### 3.4 `bookings`
A user's purchase of one or more tickets for an event, with a full price breakdown snapshot and booking-level check-in state.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | UUID | No | `gen_random_uuid()` | **PK** |
| `user_id` | UUID | No | | **FK → users.id** (RESTRICT): the buyer |
| `event_id` | UUID | No | | **FK → events.id** (RESTRICT) |
| `ticket_class_id` | UUID | **Yes** | | **FK → ticket_classes.id** (RESTRICT) |
| `ticket_class_name` | VARCHAR(100) | No | `'General'` | Name snapshot at booking time |
| `tickets` | INTEGER | No | | Number purchased, > 0 |
| `unit_price` | NUMERIC(12,2) | No | `0` | ≥ 0 |
| `base_amount` | NUMERIC(12,2) | No | `0` | ≥ 0 |
| `gst_rate` | NUMERIC(5,2) | No | `0` | 0 – 100 |
| `gst_amount` | NUMERIC(12,2) | No | `0` | ≥ 0 |
| `total_price` | NUMERIC(12,2) | No | | ≥ 0 |
| `currency` | VARCHAR(10) | No | `'INR'` | Only `INR` allowed |
| `status` | VARCHAR(20) | No | `'confirmed'` | `confirmed` / `cancelled` |
| `check_in_status` | VARCHAR(20) | No | `'not_checked_in'` | `not_checked_in` / `checked_in` |
| `checked_in_at` | TIMESTAMPTZ | **Yes** | | Set when checked in |
| `checked_in_by` | UUID | **Yes** | | **FK → users.id** (SET NULL): staff who checked in |
| `booked_at` | TIMESTAMPTZ | No | `NOW()` | |
| `updated_at` | TIMESTAMPTZ | No | `NOW()` | |

- **Checks:** `bookings_tickets_positive`, `bookings_unit_price_non_negative`, `bookings_base_amount_non_negative`, `bookings_gst_rate_range`, `bookings_gst_amount_non_negative`, `bookings_total_price_non_negative`, `bookings_currency_inr`, `bookings_status_check`, `bookings_check_in_status_check`
- **`bookings_check_in_consistency_check`:** `not_checked_in` ⇒ `checked_in_at` and `checked_in_by` are NULL; `checked_in` ⇒ `checked_in_at` is NOT NULL.
- **`bookings_cancelled_cannot_check_in`:** a cancelled booking cannot be checked in.
- **Indexes:** `bookings_user_index` (`user_id`), `bookings_event_index` (`event_id`), `bookings_ticket_class_index` (`ticket_class_id`), `bookings_user_date_index` (`user_id`, `booked_at DESC`), `bookings_event_status_index` (`event_id`, `status`), `bookings_event_checkin_index` (`event_id`, `check_in_status`)

---

### 3.5 `event_images`
Image metadata for events. The files live in external storage; only the key and metadata are stored here.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | UUID | No | `gen_random_uuid()` | **PK** |
| `event_id` | UUID | No | | **FK → events.id** (CASCADE) |
| `storage_key` | VARCHAR(500) | No | | **UNIQUE**; must not be blank |
| `original_filename` | VARCHAR(255) | No | | |
| `mime_type` | VARCHAR(100) | No | | `image/jpeg` / `image/png` / `image/webp` |
| `size_bytes` | INTEGER | No | | > 0 and ≤ 10,485,760 (10 MB) |
| `is_primary` | BOOLEAN | No | `FALSE` | Cover image flag |
| `sort_order` | INTEGER | No | `0` | ≥ 0 |
| `created_at` | TIMESTAMPTZ | No | `NOW()` | |
| `updated_at` | TIMESTAMPTZ | No | `NOW()` | |

- **Checks:** `event_images_storage_key_not_empty`, `event_images_mime_type_check`, `event_images_size_limit_check`, `event_images_sort_order_non_negative`
- **Indexes:** `event_images_event_order_index` (`event_id`, `sort_order`); `event_images_one_primary_per_event`: partial UNIQUE on `event_id` WHERE `is_primary = TRUE` (max one primary image per event)
- **Trigger:** `event_images_limit_trigger` (BEFORE INSERT/UPDATE → `enforce_event_image_limit()`): an event can have **at most 3** images.

---

### 3.6 `event_staff_assignments`
Junction table assigning `event_staff` users to events (many-to-many between `users` and `events`).

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | UUID | No | `gen_random_uuid()` | **PK** |
| `staff_id` | UUID | No | | **FK → users.id** (CASCADE) |
| `event_id` | UUID | No | | **FK → events.id** (CASCADE) |
| `assigned_by` | UUID | **Yes** | | **FK → users.id** (SET NULL): the admin who assigned |
| `created_at` | TIMESTAMPTZ | No | `NOW()` | |

- **Unique:** `event_staff_assignments_unique_staff_event` (`staff_id`, `event_id`): a staff member can be assigned to an event only once.
- **Indexes:** `event_staff_assignments_staff_index` (`staff_id`), `event_staff_assignments_event_index` (`event_id`)
- **Trigger:** `event_staff_assignments_role_trigger` (BEFORE INSERT/UPDATE → `enforce_event_staff_assignment_roles()`):
  - `staff_id` must reference a user with role `event_staff`
  - `assigned_by` (when not NULL) must reference a user with role `admin`

---

### 3.7 `tickets`
One row per individual seat/ticket of a booking. Tracks current ownership, QR version and per-ticket check-in.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | UUID | No | `gen_random_uuid()` | **PK** |
| `booking_id` | UUID | No | | **FK → bookings.id** (CASCADE) |
| `event_id` | UUID | No | | **FK → events.id** (RESTRICT) |
| `original_owner_id` | UUID | No | | **FK → users.id** (RESTRICT): first owner |
| `current_owner_id` | UUID | No | | **FK → users.id** (RESTRICT): present owner |
| `seat_number` | INTEGER | No | | > 0 |
| `qr_version` | INTEGER | No | `1` | ≥ 1; bumped on transfer |
| `status` | VARCHAR(20) | No | `'confirmed'` | `confirmed` / `cancelled` |
| `check_in_status` | VARCHAR(20) | No | `'not_checked_in'` | `not_checked_in` / `checked_in` |
| `checked_in_at` | TIMESTAMPTZ | **Yes** | | |
| `checked_in_by` | UUID | **Yes** | | **FK → users.id** (SET NULL) |
| `created_at` | TIMESTAMPTZ | No | `NOW()` | |
| `updated_at` | TIMESTAMPTZ | No | `NOW()` | |

- **Checks:** `tickets_seat_number_positive`, `tickets_qr_version_positive`, `tickets_status_check`, `tickets_check_in_status_check`, `tickets_check_in_consistency_check` (same rule as bookings), `tickets_cancelled_cannot_check_in`
- **Unique:** `tickets_unique_booking_seat` (`booking_id`, `seat_number`)
- **Indexes:** `tickets_booking_index` (`booking_id`), `tickets_current_owner_index` (`current_owner_id`, `created_at DESC`), `tickets_event_checkin_index` (`event_id`, `check_in_status`)
- **Trigger:** `tickets_booking_limit_trigger` (BEFORE INSERT/UPDATE → `enforce_ticket_booking_limit()`):
  - `seat_number` cannot exceed `bookings.tickets`
  - number of tickets in a booking cannot exceed `bookings.tickets` (checked on insert or when `booking_id` changes)
  - the referenced booking must exist

---

### 3.8 `ticket_transfers`
A transfer request/record of tickets from one user to another, within a single booking.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | UUID | No | `gen_random_uuid()` | **PK** |
| `booking_id` | UUID | No | | **FK → bookings.id** (RESTRICT) |
| `event_id` | UUID | No | | **FK → events.id** (RESTRICT) |
| `sender_id` | UUID | No | | **FK → users.id** (RESTRICT) |
| `recipient_id` | UUID | No | | **FK → users.id** (RESTRICT) |
| `ticket_count` | INTEGER | No | | > 0 |
| `status` | VARCHAR(20) | No | `'accepted'` | `pending` / `accepted` / `rejected` / `cancelled` |
| `transferred_at` | TIMESTAMPTZ | No | `NOW()` | |
| `responded_at` | TIMESTAMPTZ | **Yes** | | When the recipient responded |
| `created_at` | TIMESTAMPTZ | No | `NOW()` | |
| `updated_at` | TIMESTAMPTZ | No | `NOW()` | |

- **Checks:** `ticket_transfers_no_self_transfer` (`sender_id <> recipient_id`), `ticket_transfers_ticket_count_positive`, `ticket_transfers_status_check`
- **Indexes:** `ticket_transfers_sender_date_index` (`sender_id`, `transferred_at DESC`), `ticket_transfers_recipient_date_index` (`recipient_id`, `transferred_at DESC`), `ticket_transfers_booking_index` (`booking_id`)

---

### 3.9 `ticket_transfer_items`
Line items of a transfer: which individual tickets moved, and how each ticket's QR version changed.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | UUID | No | `gen_random_uuid()` | **PK** |
| `transfer_id` | UUID | No | | **FK → ticket_transfers.id** (CASCADE) |
| `ticket_id` | UUID | No | | **FK → tickets.id** (RESTRICT) |
| `previous_qr_version` | INTEGER | No | | QR version before transfer |
| `new_qr_version` | INTEGER | No | | QR version after transfer |
| `created_at` | TIMESTAMPTZ | No | `NOW()` | |

- **Checks:** `ticket_transfer_items_qr_version_progress` (`new_qr_version >= previous_qr_version`)
- **Unique:** `ticket_transfer_items_unique_transfer_ticket` (`transfer_id`, `ticket_id`)
- **Indexes:** `ticket_transfer_items_transfer_index` (`transfer_id`), `ticket_transfer_items_ticket_index` (`ticket_id`, `created_at DESC`)

---

## 5. Relationships at a Glance

| Relationship | Cardinality | Meaning |
|---|---|---|
| `events` → `ticket_classes` | 1 : 0..N (max 10) | An event has up to 10 pricing tiers |
| `events` → `event_images` | 1 : 0..N (max 3) | An event has up to 3 images, one primary |
| `events` → `bookings` | 1 : 0..N | Bookings are made for an event |
| `users` → `bookings` (`user_id`) | 1 : 0..N | A user can make many bookings |
| `users` → `bookings` (`checked_in_by`) | 0..1 : 0..N | Staff who checked a booking in |
| `ticket_classes` → `bookings` | 0..1 : 0..N | Booking may reference a tier (nullable) |
| `users` ↔ `events` via `event_staff_assignments` | M : N | Staff assigned to events (unique pair) |
| `users` → `event_staff_assignments` (`assigned_by`) | 0..1 : 0..N | Admin who made the assignment |
| `bookings` → `tickets` | 1 : 0..N (≤ `bookings.tickets`) | A booking is split into individual tickets |
| `users` → `tickets` | `original_owner_id`, `current_owner_id`, `checked_in_by` | Ownership and check-in actor |
| `bookings` → `ticket_transfers` | 1 : 0..N | Transfers happen within a booking |
| `users` → `ticket_transfers` | `sender_id`, `recipient_id` | Who sends and who receives |
| `ticket_transfers` → `ticket_transfer_items` | 1 : 0..N | Tickets moved in a transfer |
| `tickets` → `ticket_transfer_items` | 1 : 0..N | A ticket can appear in many transfers |

---

## 6. Business Rules Enforced in the Database

1. **Currency is INR only** across `events`, `ticket_classes` and `bookings`.
2. **Email is unique case-insensitively**; roles are limited to `user`, `admin`, `event_staff`.
3. **Max 10 ticket classes per event** and **max 3 images per event** (triggers); at most **one primary image** per event (partial unique index).
4. **Only `event_staff` users can be assigned to events, and only an `admin` can be the assigner** (trigger).
5. **Check-in consistency** on bookings and tickets: a not-checked-in row has no timestamp or actor; a checked-in row must have a timestamp; **cancelled rows cannot be checked in**.
6. **Tickets never exceed the booking:** `seat_number ≤ bookings.tickets`, and the ticket count per booking never exceeds `bookings.tickets` (trigger).
7. **A seat number is unique within a booking**, and a ticket appears at most once per transfer.
8. **No self-transfers**, and QR versions can never go backwards in a transfer item.
9. **Deletion safety:** financial and ownership records (bookings, tickets, transfers) use `RESTRICT`; dependent child data (ticket classes, images, staff assignments, transfer items, a booking's tickets) uses `CASCADE`; "who did it" references use `SET NULL`.
