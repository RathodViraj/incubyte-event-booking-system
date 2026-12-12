# Event Ticket Booking System

A full-stack Event Ticket Booking System built with Node.js, TypeScript, Express, PostgreSQL (Neon), Prisma ORM, React, Vite, and Tailwind CSS.

> **Current Status:** Module 16 (Ticket Splitting & Sharing, recipient search & recent suggestions, individual QR rotation, and transfer history) implemented and verified.

## Project Structure

```text
.
├── Backend/          # Node.js + TypeScript + Express + Prisma API
├── Frontend/         # React + TypeScript + Vite + Tailwind CSS SPA
├── Docs/             # Assessment specification, instructions, and Todo checklist
├── .gitignore
└── README.md
```

## Prerequisites

- **Node.js** (v20+ recommended; verified with v24.19.0)
- **npm** (v10+ recommended)
- **Neon PostgreSQL** database (connection strings for development and testing)

## Environment Variables

Copy the example environment files and configure your Neon connection strings and JWT secret:

- **Backend**: Copy `Backend/.env.example` to `Backend/.env` and set:
  - `PORT` (default `5000`)
  - `NODE_ENV` (`development`)
  - `CORS_ORIGIN` (default `http://localhost:5173`)
  - `DATABASE_URL` (Neon PostgreSQL connection string with `?sslmode=require`)
  - `TEST_DATABASE_URL` (separate Neon database/branch connection string for automated tests)
  - `JWT_SECRET` (random secret string, minimum 16 characters; 32+ recommended)
  - `JWT_EXPIRES_IN` (token TTL, default `1d`)
- **Frontend**: Copy `Frontend/.env.example` to `Frontend/.env` and set:
  - `VITE_API_BASE_URL` (default `http://localhost:5000/api`)

Never commit `.env` files or real credentials.

## Local Setup & Commands

### Backend (`Backend/`)

```bash
cd Backend
npm install
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

Available backend scripts:

- `npm run dev` — Start development server with hot reload (`tsx watch`)
- `npm run build` — Compile TypeScript to `dist/`
- `npm start` — Run compiled production server
- `npm test` — Run Jest & Supertest test suite (`--runInBand`)
- `npm run lint` — Run ESLint
- `npm run format:check` — Verify Prettier formatting
- `npm run prisma:generate` — Generate Prisma Client
- `npm run prisma:migrate` — Run Prisma database migrations

Health-check endpoint: `GET http://localhost:5000/api/health`

#### Backend Docker Build & Run

```bash
cd Backend
docker build -t event-booking-backend .
docker run --rm -p 5000:5000 --env-file .env event-booking-backend
```

### Frontend (`Frontend/`)

```bash
cd Frontend
npm install
npm run dev
```

Available frontend scripts:

- `npm run dev` — Start Vite development server (`http://localhost:5173`)
- `npm run build` — Type-check and build production bundle to `dist/`
- `npm test` — Run Vitest + React Testing Library tests
- `npm run lint` — Run ESLint
- `npm run format:check` — Verify Prettier formatting

## Database Design & Constraints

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

## Authentication Endpoints & Token Usage

### `POST /api/auth/register`

Registers a new standard user account (`role` is always `'user'`; any client-supplied `role` is ignored).

- **Request Body**:
  ```json
  {
    "name": "Alice Developer",
    "email": "alice@example.com",
    "password": "Password123!"
  }
  ```
- **Validation**: `name` (1–100 chars), valid `email` (trimmed and lowercased), `password` (8–128 chars, non-whitespace).
- **Success (`201 Created`)**: Returns `{ "success": true, "data": { "user": { "id", "name", "email", "role", "createdAt", "updatedAt" } } }` (`passwordHash` is never returned).
- **Errors**: `422` (`10008` `VALIDATION_ERROR`), `409` (`30002` `EMAIL_ALREADY_EXISTS`), `400` (`10002` `INVALID_REQUEST_BODY`).

### `POST /api/auth/login` (Standard Users)

Authenticates a standard user (`role: "user"`) and returns a signed JWT. Admin accounts are rejected with `403` (`20006` `FORBIDDEN`) and must use `/api/auth/admin/login`.

- **Request Body**:
  ```json
  {
    "email": "alice@example.com",
    "password": "Password123!"
  }
  ```
- **Success (`200 OK`)**: Returns `{ "success": true, "data": { "user": { ... }, "token": "<jwt>", "refreshToken": "<7d-refresh-jwt>" } }`.
- **Errors**: `401` (`20010` `INVALID_CREDENTIALS`), `403` (`20006` `FORBIDDEN`), `422` (`10008` `VALIDATION_ERROR`).

### `POST /api/auth/admin/login` (Admin Portal)

Authenticates an administrator (`role: "admin"`) and returns a signed JWT. Standard user and event staff accounts are rejected with `403` (`20007` `ADMIN_ONLY_ROUTE`).

- **Request Body**:
  ```json
  {
    "email": "admin@example.com",
    "password": "Password123!"
  }
  ```
- **Success (`200 OK`)**: Returns `{ "success": true, "data": { "user": { ... }, "token": "<jwt>", "refreshToken": "<7d-refresh-jwt>" } }`.
- **Errors**: `401` (`20010` `INVALID_CREDENTIALS`), `403` (`20007` `ADMIN_ONLY_ROUTE`), `422` (`10008` `VALIDATION_ERROR`).

### `POST /api/auth/staff/login` (Event Staff Portal)

Authenticates an Event Staff member (`role: "event_staff"`) and returns a signed JWT. Standard user and admin accounts are rejected with `403` (`20011` `STAFF_ONLY_ROUTE`).

- **Frontend Portals**: Member sign-in is served on `/login`, while Admin and Event Staff share the dedicated Operations Portal at `/staff/login` and `/admin/login`.
- **Success (`200 OK`)**: Returns `{ "success": true, "data": { "user": { ... }, "token": "<jwt>", "refreshToken": "<7d-refresh-jwt>" } }`.
- **Errors**: `401` (`20010` `INVALID_CREDENTIALS`), `403` (`20011` `STAFF_ONLY_ROUTE`), `422` (`10008` `VALIDATION_ERROR`).

### `POST /api/auth/refresh` (Refresh & Rotate Tokens)

Validates a non-revoked 7-day refresh JWT (`JWT_REFRESH_EXPIRES_IN=7d`), blacklists the consumed refresh token in Redis (`auth:blacklist:<jti>` with matching TTL), and returns a fresh `{ user, token, refreshToken }` pair.

- **Request Body**: `{ "refreshToken": "<7d-refresh-jwt>" }`
- **Success (`200 OK`)**: Returns `{ "success": true, "data": { "user": { ... }, "token": "<jwt>", "refreshToken": "<new-7d-refresh-jwt>" } }`.
- **Errors**: `401` (`20012` `INVALID_REFRESH_TOKEN`, `20013` `TOKEN_REVOKED`, `20003` `TOKEN_EXPIRED`), `422` (`10008` `VALIDATION_ERROR`).

### `POST /api/auth/logout` (Authenticated, Revoke Tokens in Redis)

Blacklists the caller's Bearer access token (and optional body `refreshToken`) in Redis until each token's expiration (`REDIS_URL` backed, with automatic in-memory fallback when `REDIS_URL` is omitted).

- **Headers**: `Authorization: Bearer <jwt>`
- **Request Body**: `{ "refreshToken": "<optional-7d-refresh-jwt>" }`
- **Success (`200 OK`)**: `{ "success": true, "data": { "message": "Logged out successfully" } }`.
- **Errors**: `401` (`20001` `NO_TOKEN_PROVIDED`, `20002` `INVALID_AUTH_TOKEN`, `20013` `TOKEN_REVOKED`).

### Using Bearer Tokens on Protected Routes

Include the JWT in the `Authorization` header:

```http
Authorization: Bearer <jwt>
```

- **Authentication errors (`401`)**: `20001` (`NO_TOKEN_PROVIDED`), `20002` (`INVALID_AUTH_TOKEN`), `20003` (`TOKEN_EXPIRED`), `20013` (`TOKEN_REVOKED`).
- **Authorization errors (`403`)**: `20007` (`ADMIN_ONLY_ROUTE`) for admin-only routes accessed by standard users, `20006` (`FORBIDDEN`) for other role mismatches.

## Event Management Endpoints

All `/api/events` routes require a valid Bearer JWT (`Authorization: Bearer <jwt>`).

### `POST /api/events` (Admin only)

Creates a new upcoming event.

- **Request Body**:
  ```json
  {
    "eventCode": "CONF-2027",
    "name": "TypeScript Summit",
    "venue": "Grand Convention Hall",
    "category": "conference",
    "description": "Two days of architectural deep dives and live demos.",
    "eventStart": "2027-05-15T18:00:00.000Z",
    "googleMapsUrl": "https://maps.google.com/?q=Grand+Convention+Hall",
    "gstRate": 18,
    "ticketClasses": [
      { "name": "Standard", "price": 999, "availableSeats": 150 },
      { "name": "VIP", "price": 2499, "availableSeats": 50 }
    ]
  }
  ```
- **Validation**: Non-empty `eventCode` (max 50), `name` (max 200), `venue` (max 255), `category` (max 100); optional `description` (max 500 characters); valid future ISO 8601 `eventStart`; optional valid Google Maps URL (`googleMapsUrl`, max 1000); `gstRate` between `0` and `100` (default `0`); `1`–`10` unique `ticketClasses` per event (or legacy `ticketPrice >= 0` + integer `availableSeats >= 0`, normalized to a `General` class). All monetary values use `INR`.
- **Success (`201 Created`)**: `{ "success": true, "data": { "event": { ... "description": "...", "currency": "INR", "gstRate": 18, "googleMapsUrl": "...", "hypeCount": 0, "bookedTickets": 0, "totalCapacity": 200, "bookingPercentage": 0, "ticketClasses": [ ... ] } } }`.
- **Errors**: `401` (`20001`/`20002`/`20003`), `403` (`20007` `ADMIN_ONLY_ROUTE`), `400` (`40006` `INVALID_EVENT_DATE`), `409` (`40002` `EVENT_CODE_ALREADY_EXISTS`), `422` (`10008` `VALIDATION_ERROR`).

### `GET /api/events` (Authenticated)

Lists upcoming events (`eventStart > now`), ordered chronologically by `eventStart` ascending by default, or ranked by most hyped when `sortBy=most_hyped`. Sold-out upcoming events (`availableSeats === 0`) remain included.

- **Query Parameters**:
  - `page` — Page number (`>= 1`, default `1`)
  - `limit` — Page size (`1`–`50`, default `10`)
  - `sortBy` — `'date'` (default) or `'most_hyped'`
  - `hypeInterval` — Optional ranking window `'24h'`, `'3d'`, or `'7d'` (counts only hype records created within the window and includes `intervalHypeCount`)
- **Success (`200 OK`)**: `{ "success": true, "data": { "events": [ ... ], "pagination": { "page": 1, "limit": 10, "totalItems": 12, "totalPages": 2, "hasNextPage": true, "hasPrevPage": false } } }`.

### `GET /api/events/:id` (Authenticated)

Returns single event details with `description`, `ticketClasses`, `hypeCount`, `hasHyped`, `bookedTickets`, `totalCapacity`, and `bookingPercentage` (`(bookedTickets / totalCapacity) * 100`).

### `POST /api/events/:id/hype` (Standard User Only)

Records a hype reaction for an upcoming event once per standard user (`UNIQUE (event_id, user_id)` constraint in PostgreSQL). Admin accounts are rejected with `403` (`20006` `FORBIDDEN`), past events with `400` (`40004` `EVENT_ALREADY_STARTED`), and duplicate hypes with `409` (`40014` `EVENT_ALREADY_HYPED`).

### `GET /api/events/hyped/me` & `GET /api/events/users/:userId/hyped` (Standard User Only, Self Only)

Lists events hyped by the authenticated standard user. Admin accounts or accessing another user's `:userId` are rejected with `403` (`20006` `FORBIDDEN`).

### `GET /api/events/search` (Authenticated)

Searches upcoming events (`eventStart > now`) using optional query parameters, sorting, and pagination:

- `name` — Partial, case-insensitive match on event name
- `venue` — Partial, case-insensitive match on venue
- `category` — Partial, case-insensitive match on category
- `startDate` — Inclusive lower date/datetime boundary (`YYYY-MM-DD` expands to `00:00:00.000Z`, or exact ISO 8601 datetime)
- `endDate` — Inclusive upper date/datetime boundary (`YYYY-MM-DD` expands to `23:59:59.999Z`, or exact ISO 8601 datetime)
- `minPrice` — Inclusive minimum ticket price (`>= 0`)
- `maxPrice` — Inclusive maximum ticket price (`>= 0`)
- `sortBy` — `'date'` (default) or `'most_hyped'`
- `hypeInterval` — `'24h'`, `'3d'`, or `'7d'`
- `page` — Page number (`>= 1`, default `1`)
- `limit` — Page size (`1`–`50`, default `10`)
- **Validation**: Rejects invalid dates/numbers, negative prices, invalid pagination parameters, `startDate > endDate`, or `minPrice > maxPrice` with `422` (`10008` `VALIDATION_ERROR`).
- **Success (`200 OK`)**: `{ "success": true, "data": { "events": [ ... ], "pagination": { ... } } }` (empty `events` array when no matches).

### `PUT /api/events/:id` (Admin only)

Updates one or more event fields (`eventCode`, `name`, `venue`, `category`, `eventStart`, `googleMapsUrl` — set `null` or `""` to remove, `gstRate`, `ticketClasses`, `ticketPrice`, `availableSeats`). Retaining the event's existing `eventCode` is allowed; changing to another event's code is rejected. Removing a ticket class with existing bookings is rejected with `409` (`40008` `TICKET_CLASS_HAS_BOOKINGS`).

- **Success (`200 OK`)**: `{ "success": true, "data": { "event": { ... } } }`.
- **Errors**: `404` (`40001` `EVENT_NOT_FOUND`, `40007` `TICKET_CLASS_NOT_FOUND`), `409` (`40002` `EVENT_CODE_ALREADY_EXISTS`, `40008` `TICKET_CLASS_HAS_BOOKINGS`), `400` (`40006` `INVALID_EVENT_DATE`), `422` (`10008` `VALIDATION_ERROR`).

### `DELETE /api/events/:id` (Admin only)

Deletes an event that has no existing bookings.

- **Success (`200 OK`)**: `{ "success": true, "data": { "id": "<uuid>" } }`.
- **Errors**: `404` (`40001` `EVENT_NOT_FOUND`), `409` (`40003` `EVENT_HAS_BOOKINGS`).

### `POST /api/events/:id/add-seats` (Admin only)

Atomically adds seats to an event (and to the specified `ticketClassId` or primary ticket class).

- **Request Body**: `{ "seats": 50, "ticketClassId": "<optional-uuid>" }` (`seats` integer `>= 1`).
- **Success (`200 OK`)**: `{ "success": true, "data": { "event": { ... } } }`.
- **Errors**: `404` (`40001` `EVENT_NOT_FOUND`, `40007` `TICKET_CLASS_NOT_FOUND`), `422` (`10008` `VALIDATION_ERROR`).

## Event Image Endpoints & Pluggable Storage

Event images are persisted behind the `IImageStorageProvider` interface (`Backend/src/modules/storage/imageStorage.types.ts`) and configured via `IMAGE_STORAGE_PROVIDER` (`cloudinary` when Cloudinary credentials or `IMAGE_STORAGE_PROVIDER="cloudinary"` are configured, storing assets under `<CLOUDINARY_FOLDER>/events/<eventId>/<uuid>` on Cloudinary CDN; or `local` to serve files from disk at `/api/uploads/...`). Swapping storage backends only touches `Backend/src/modules/storage/` and `storage.factory.ts` without modifying upload routes, controllers, services, or the frontend. Event list (`GET /api/events`) and search (`GET /api/events/search`) responses exclude image data.

- `POST /api/events` (Admin only) — Also accepts `multipart/form-data` with up to 3 `images` files (JPEG/PNG/WebP, max 10 MB each); the first uploaded image is marked primary.
- `GET /api/events/:id/images` (Authenticated) — Lists all images for an event (`{ eventId, images, primaryImage }`).
- `GET /api/events/:id/images/primary` (Authenticated) — Retrieves the primary image for an event (`{ eventId, primaryImage }`).
- `POST /api/events/:id/images` (Admin only, `multipart/form-data` `images` field) — Uploads 1–3 images (enforcing max 3 images per event).
- `PUT /api/events/:id/images/:imageId` (Admin only, `multipart/form-data` `image` field) — Replaces an existing image while preserving primary/order state and cleaning up the previous file.
- `PATCH /api/events/:id/images/:imageId/primary` (Admin only) — Marks an existing image as the primary event image.
- `DELETE /api/events/:id/images/:imageId` (Admin only) — Removes an image from DB and storage, automatically promoting the next remaining image if the primary image was removed.

## Booking Endpoints

All booking endpoints require a valid Bearer JWT (`Authorization: Bearer <jwt>`).

### `POST /api/events/:id/book` (Standard User Only)

Atomically books tickets for an upcoming event and selected ticket class inside a PostgreSQL transaction using row-level locking (`SELECT ... FOR UPDATE`) to prevent overselling under concurrent requests. Admin accounts are rejected with `403` (`20006` `FORBIDDEN`).

- **Request Body**: `{ "tickets": 2, "ticketClassId": "<uuid>" }` (`tickets` positive whole integer between `1` and `10`; `ticketClassId` is required when the event has multiple ticket classes).
- **Behavior**:
  - Rejects admin accounts (`403` `20006` `FORBIDDEN`), past/already-started events (`400` `40004` `EVENT_ALREADY_STARTED`), sold-out classes/events (`409` `40005` `EVENT_SOLD_OUT`), and requests exceeding class `availableSeats` (`409` `50002` `INSUFFICIENT_SEATS`).
  - Computes decimal-safe INR breakdown (`baseAmount`, `gstRate`, `gstAmount`, `totalPrice`) using `PricingService`, decrements both `ticket_classes.available_seats` and `events.available_seats`, and snapshots the pricing breakdown onto the `bookings` row in the same transaction.
- **Success (`201 Created`)**: `{ "success": true, "data": { "booking": { "id", "userId", "eventId", "ticketClassId", "ticketClassName", "tickets", "unitPrice", "baseAmount", "gstRate", "gstAmount", "totalPrice", "currency": "INR", "status", "bookedAt", "updatedAt", "event": { ... } } } }`.
- **Errors**: `401` (`20001`/`20002`/`20003`), `403` (`20006` `FORBIDDEN`), `404` (`40001` `EVENT_NOT_FOUND`, `40007` `TICKET_CLASS_NOT_FOUND`), `400` (`40004` `EVENT_ALREADY_STARTED`, `50007` `TICKET_CLASS_REQUIRED`), `409` (`40005` `EVENT_SOLD_OUT`, `50002` `INSUFFICIENT_SEATS`), `422` (`10008` `VALIDATION_ERROR`).

### `GET /api/bookings/me` (Authenticated)

Lists only the authenticated user's bookings (ordered by `bookedAt` descending), including each booking's associated event details and verifiable QR pass credentials (`qrPayload`, `qrCodeDataUrl` for confirmed bookings; `null` for cancelled bookings) without exposing any other user's data.

- **Success (`200 OK`)**: `{ "success": true, "data": { "bookings": [ ... ] } }`.

### `GET /api/bookings/:id/ticket` (Authenticated, Booking Owner Only)

Returns the single downloadable pass payload for a confirmed booking, containing event metadata, primary event image URL (`primaryImageUrl`), ticket class & quantity, INR pricing/GST breakdown, and the matching HMAC-signed QR payload (`qrPayload`) + PNG QR code data URL (`qrCodeDataUrl`) with zero user PII. Multi-ticket bookings return one consolidated pass covering all seats (`tickets` count).

- **Success (`200 OK`)**: `{ "success": true, "data": { "ticket": { "bookingId", "eventId", "eventCode", "eventName", "venue", "category", "eventStart", "googleMapsUrl", "bookedAt", "status", "ticketClassId", "ticketClassName", "tickets", "unitPrice", "baseAmount", "gstRate", "gstAmount", "totalPrice", "currency", "primaryImageUrl", "qrPayload", "qrCodeDataUrl" } } }`.
- **Errors**: `401` (`20001`/`20002`/`20003`), `403` (`50006` `BOOKING_OWNERSHIP_REQUIRED`), `404` (`50001` `BOOKING_NOT_FOUND`), `409` (`50008` `TICKET_UNAVAILABLE_FOR_CANCELLED_BOOKING`), `422` (`10008` `VALIDATION_ERROR`).

### `POST /api/bookings/:id/cancel` (Authenticated, Booking Owner Only)

Atomically cancels a confirmed booking inside a PostgreSQL transaction before the event starts and restores its booked seats to the event exactly once.

- **Behavior**:
  - Locks the booking row (`FOR UPDATE`), verifies ownership (`userId === req.user.id`), confirms the booking is not already cancelled, locks the associated event row (`FOR UPDATE`), and verifies `eventStart > now`.
  - Transitions `bookings.status` from `'confirmed'` to `'cancelled'` and increments `events.available_seats` by `booking.tickets` in the same transaction.
- **Success (`200 OK`)**: `{ "success": true, "data": { "booking": { ... "status": "cancelled", "event": { ... } } } }`.
- **Errors**: `401` (`20001`/`20002`/`20003`), `403` (`50006` `BOOKING_OWNERSHIP_REQUIRED`), `404` (`50001` `BOOKING_NOT_FOUND`), `400` (`50005` `CANCELLATION_WINDOW_CLOSED`), `409` (`50004` `BOOKING_ALREADY_CANCELLED`, `50012` `CANNOT_CANCEL_CHECKED_IN_BOOKING`), `422` (`10008` `VALIDATION_ERROR`).

## Event Staff & Ticket Check-In Endpoints

### Admin Staff Management (Admin Only)

- `POST /api/staff` — Create an `event_staff` account (`name`, `email`, `password`, optional `eventIds`).
- `GET /api/staff` — List all `event_staff` accounts and their assigned events.
- `GET /api/staff/:staffId` — Retrieve one `event_staff` account and assigned events.
- `PATCH /api/staff/:staffId` — Update staff `name`, optional `password`, or `eventIds`.
- `PUT /api/staff/:staffId/events` — Replace assigned `eventIds` for a staff member.
- `POST /api/staff/:staffId/events` — Assign a staff member to `{ eventId }`.
- `DELETE /api/staff/:staffId/events/:eventId` — Unassign a staff member from an event.
- `DELETE /api/staff/:staffId` — Delete an `event_staff` account.

### Event Staff Check-In Operations (`event_staff` Only)

- `GET /api/staff/events` — List only the events assigned to the authenticated `event_staff` user with check-in counts.
- `GET /api/staff/events/:eventId` — Retrieve one assigned event (returns `403` `30006` `STAFF_NOT_ASSIGNED_TO_EVENT` for unassigned events).
- `POST /api/staff/tickets/verify` — Verify an HMAC-signed ticket QR payload (`{ qrData, eventId? }`), checking booking existence, assigned event authorization, and returning `verificationStatus` (`valid`, `already_checked_in`, or `cancelled`) with attendee/booking details.
- `POST /api/staff/tickets/check-in` — Atomically mark a confirmed booking as `checked_in` inside a PostgreSQL transaction (`SELECT ... FOR UPDATE`), storing `checkedInAt` and `checkedInBy`. Rejects invalid QRs (`400` `50009`), unassigned events (`403` `30006`), cancelled bookings (`409` `50011`), and duplicate/concurrent check-ins (`409` `50010`).

## Ticket Splitting & Sharing Endpoints (`user` Only)

Transfers use an immediate atomic ownership-transfer workflow (`status: "accepted"`) inside a PostgreSQL `FOR UPDATE` transaction. Splitting preserves the original booking's `totalPrice` and GST breakdown, rotates `qrVersion` on each transferred ticket to immediately invalidate the prior owner's QR code (and invalidates the consolidated `v1` booking QR), and supports re-sharing by recipients.

- `POST /api/bookings/:id/split` — Atomically splits `{ ticketIds, recipientEmail }` to an existing standard `user` account (rejects self-sharing, non-owners, cancelled/checked-in/started-event tickets, and non-user recipients).
- `GET /api/tickets/recipients/search?q=<partial>&limit=8` — Case-insensitive partial email search over registered `user` accounts (excluding self).
- `GET /api/tickets/recipients/recent` — Returns the last 3 unique recipient emails from the authenticated user's own transfer history.
- `GET /api/tickets/transfers/sent` — Lists tickets shared by the authenticated user.
- `GET /api/tickets/transfers/received` — Lists tickets received by the authenticated user.
- `GET /api/tickets/received` — Lists received tickets grouped by booking with `originalOwner`, `sharedBy`, transfer status/date, and individual `v2` QR passes.
- `GET /api/tickets/:ticketId/pass` — Returns an individual downloadable pass for any ticket currently owned by the authenticated user.
