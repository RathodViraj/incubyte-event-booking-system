# Event Ticket Booking System: Backend Architecture

## 1. Technology Stack

-   Node.js
-   TypeScript
-   Express
-   PostgreSQL
-   Redis
-   Prisma ORM
-   Zod for request/input validation
-   JSON Web Tokens (JWT) for authentication
-   bcrypt for password hashing
-   Jest for unit tests
-   Supertest for HTTP/API integration tests

## 2. Backend structure:

``` text
backend/
  prisma/
    schema.prisma
    migrations/
  src/
    config/
    middleware/
    modules/
      auth/
      users/
      events/
      bookings/
    utils/
    app.ts
    server.ts
  tests/
    unit/
    integration/
  .env.example
  .Dockerfile
  package.json
```

## 3. Endpoint and Usage

### I. Authentication Endpoints & Token Usage

#### `POST /api/auth/register`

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

#### `POST /api/auth/login` (Standard Users)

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

#### `POST /api/auth/admin/login` (Admin Portal)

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

#### `POST /api/auth/staff/login` (Event Staff Portal)

Authenticates an Event Staff member (`role: "event_staff"`) and returns a signed JWT. Standard user and admin accounts are rejected with `403` (`20011` `STAFF_ONLY_ROUTE`).

- **Frontend Portals**: Member sign-in is served on `/login`, while Admin and Event Staff share the dedicated Operations Portal at `/staff/login` and `/admin/login`.
- **Success (`200 OK`)**: Returns `{ "success": true, "data": { "user": { ... }, "token": "<jwt>", "refreshToken": "<7d-refresh-jwt>" } }`.
- **Errors**: `401` (`20010` `INVALID_CREDENTIALS`), `403` (`20011` `STAFF_ONLY_ROUTE`), `422` (`10008` `VALIDATION_ERROR`).

#### `POST /api/auth/refresh` (Refresh & Rotate Tokens)

Validates a non-revoked 7-day refresh JWT (`JWT_REFRESH_EXPIRES_IN=7d`), blacklists the consumed refresh token in Redis (`auth:blacklist:<jti>` with matching TTL), and returns a fresh `{ user, token, refreshToken }` pair.

- **Request Body**: `{ "refreshToken": "<7d-refresh-jwt>" }`
- **Success (`200 OK`)**: Returns `{ "success": true, "data": { "user": { ... }, "token": "<jwt>", "refreshToken": "<new-7d-refresh-jwt>" } }`.
- **Errors**: `401` (`20012` `INVALID_REFRESH_TOKEN`, `20013` `TOKEN_REVOKED`, `20003` `TOKEN_EXPIRED`), `422` (`10008` `VALIDATION_ERROR`).

#### `POST /api/auth/logout` (Authenticated, Revoke Tokens in Redis)

Blacklists the caller's Bearer access token (and optional body `refreshToken`) in Redis until each token's expiration (`REDIS_URL` backed, with automatic in-memory fallback when `REDIS_URL` is omitted).

- **Headers**: `Authorization: Bearer <jwt>`
- **Request Body**: `{ "refreshToken": "<optional-7d-refresh-jwt>" }`
- **Success (`200 OK`)**: `{ "success": true, "data": { "message": "Logged out successfully" } }`.
- **Errors**: `401` (`20001` `NO_TOKEN_PROVIDED`, `20002` `INVALID_AUTH_TOKEN`, `20013` `TOKEN_REVOKED`).

#### Using Bearer Tokens on Protected Routes

Include the JWT in the `Authorization` header:

```http
Authorization: Bearer <jwt>
```

- **Authentication errors (`401`)**: `20001` (`NO_TOKEN_PROVIDED`), `20002` (`INVALID_AUTH_TOKEN`), `20003` (`TOKEN_EXPIRED`), `20013` (`TOKEN_REVOKED`).
- **Authorization errors (`403`)**: `20007` (`ADMIN_ONLY_ROUTE`) for admin-only routes accessed by standard users, `20006` (`FORBIDDEN`) for other role mismatches.

### II. Event Management Endpoints

All `/api/events` routes require a valid Bearer JWT (`Authorization: Bearer <jwt>`).

#### `POST /api/events` (Admin only)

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

#### `GET /api/events` (Authenticated)

Lists upcoming events (`eventStart > now`), ordered chronologically by `eventStart` ascending by default, or ranked by most hyped when `sortBy=most_hyped`. Sold-out upcoming events (`availableSeats === 0`) remain included.

- **Query Parameters**:
  - `page` — Page number (`>= 1`, default `1`)
  - `limit` — Page size (`1`–`50`, default `10`)
  - `sortBy` — `'date'` (default) or `'most_hyped'`
  - `hypeInterval` — Optional ranking window `'24h'`, `'3d'`, or `'7d'` (counts only hype records created within the window and includes `intervalHypeCount`)
- **Success (`200 OK`)**: `{ "success": true, "data": { "events": [ ... ], "pagination": { "page": 1, "limit": 10, "totalItems": 12, "totalPages": 2, "hasNextPage": true, "hasPrevPage": false } } }`.

#### `GET /api/events/:id` (Authenticated)

Returns single event details with `description`, `ticketClasses`, `hypeCount`, `hasHyped`, `bookedTickets`, `totalCapacity`, and `bookingPercentage` (`(bookedTickets / totalCapacity) * 100`).

#### `POST /api/events/:id/hype` (Standard User Only)

Records a hype reaction for an upcoming event once per standard user (`UNIQUE (event_id, user_id)` constraint in PostgreSQL). Admin accounts are rejected with `403` (`20006` `FORBIDDEN`), past events with `400` (`40004` `EVENT_ALREADY_STARTED`), and duplicate hypes with `409` (`40014` `EVENT_ALREADY_HYPED`).

#### `GET /api/events/hyped/me` & `GET /api/events/users/:userId/hyped` (Standard User Only, Self Only)

Lists events hyped by the authenticated standard user. Admin accounts or accessing another user's `:userId` are rejected with `403` (`20006` `FORBIDDEN`).

#### `GET /api/events/search` (Authenticated)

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

#### `PUT /api/events/:id` (Admin only)

Updates one or more event fields (`eventCode`, `name`, `venue`, `category`, `eventStart`, `googleMapsUrl` — set `null` or `""` to remove, `gstRate`, `ticketClasses`, `ticketPrice`, `availableSeats`). Retaining the event's existing `eventCode` is allowed; changing to another event's code is rejected. Removing a ticket class with existing bookings is rejected with `409` (`40008` `TICKET_CLASS_HAS_BOOKINGS`).

- **Success (`200 OK`)**: `{ "success": true, "data": { "event": { ... } } }`.
- **Errors**: `404` (`40001` `EVENT_NOT_FOUND`, `40007` `TICKET_CLASS_NOT_FOUND`), `409` (`40002` `EVENT_CODE_ALREADY_EXISTS`, `40008` `TICKET_CLASS_HAS_BOOKINGS`), `400` (`40006` `INVALID_EVENT_DATE`), `422` (`10008` `VALIDATION_ERROR`).

#### `DELETE /api/events/:id` (Admin only)

Deletes an event that has no existing bookings.

- **Success (`200 OK`)**: `{ "success": true, "data": { "id": "<uuid>" } }`.
- **Errors**: `404` (`40001` `EVENT_NOT_FOUND`), `409` (`40003` `EVENT_HAS_BOOKINGS`).

#### `POST /api/events/:id/add-seats` (Admin only)

Atomically adds seats to an event (and to the specified `ticketClassId` or primary ticket class).

- **Request Body**: `{ "seats": 50, "ticketClassId": "<optional-uuid>" }` (`seats` integer `>= 1`).
- **Success (`200 OK`)**: `{ "success": true, "data": { "event": { ... } } }`.
- **Errors**: `404` (`40001` `EVENT_NOT_FOUND`, `40007` `TICKET_CLASS_NOT_FOUND`), `422` (`10008` `VALIDATION_ERROR`).

### III. Event Image Endpoints & Pluggable Storage

Event images are persisted behind the `IImageStorageProvider` interface (`Backend/src/modules/storage/imageStorage.types.ts`) and configured via `IMAGE_STORAGE_PROVIDER` (`cloudinary` when Cloudinary credentials or `IMAGE_STORAGE_PROVIDER="cloudinary"` are configured, storing assets under `<CLOUDINARY_FOLDER>/events/<eventId>/<uuid>` on Cloudinary CDN; or `local` to serve files from disk at `/api/uploads/...`). Swapping storage backends only touches `Backend/src/modules/storage/` and `storage.factory.ts` without modifying upload routes, controllers, services, or the frontend. Event list (`GET /api/events`) and search (`GET /api/events/search`) responses exclude image data.

- `POST /api/events` (Admin only) — Also accepts `multipart/form-data` with up to 3 `images` files (JPEG/PNG/WebP, max 10 MB each); the first uploaded image is marked primary.
- `GET /api/events/:id/images` (Authenticated) — Lists all images for an event (`{ eventId, images, primaryImage }`).
- `GET /api/events/:id/images/primary` (Authenticated) — Retrieves the primary image for an event (`{ eventId, primaryImage }`).
- `POST /api/events/:id/images` (Admin only, `multipart/form-data` `images` field) — Uploads 1–3 images (enforcing max 3 images per event).
- `PUT /api/events/:id/images/:imageId` (Admin only, `multipart/form-data` `image` field) — Replaces an existing image while preserving primary/order state and cleaning up the previous file.
- `PATCH /api/events/:id/images/:imageId/primary` (Admin only) — Marks an existing image as the primary event image.
- `DELETE /api/events/:id/images/:imageId` (Admin only) — Removes an image from DB and storage, automatically promoting the next remaining image if the primary image was removed.

### IV. Booking Endpoints

All booking endpoints require a valid Bearer JWT (`Authorization: Bearer <jwt>`).

#### `POST /api/events/:id/book` (Standard User Only)

Atomically books tickets for an upcoming event and selected ticket class inside a PostgreSQL transaction using row-level locking (`SELECT ... FOR UPDATE`) to prevent overselling under concurrent requests. Admin accounts are rejected with `403` (`20006` `FORBIDDEN`).

- **Request Body**: `{ "tickets": 2, "ticketClassId": "<uuid>" }` (`tickets` positive whole integer between `1` and `10`; `ticketClassId` is required when the event has multiple ticket classes).
- **Behavior**:
  - Rejects admin accounts (`403` `20006` `FORBIDDEN`), past/already-started events (`400` `40004` `EVENT_ALREADY_STARTED`), sold-out classes/events (`409` `40005` `EVENT_SOLD_OUT`), and requests exceeding class `availableSeats` (`409` `50002` `INSUFFICIENT_SEATS`).
  - Computes decimal-safe INR breakdown (`baseAmount`, `gstRate`, `gstAmount`, `totalPrice`) using `PricingService`, decrements both `ticket_classes.available_seats` and `events.available_seats`, and snapshots the pricing breakdown onto the `bookings` row in the same transaction.
- **Success (`201 Created`)**: `{ "success": true, "data": { "booking": { "id", "userId", "eventId", "ticketClassId", "ticketClassName", "tickets", "unitPrice", "baseAmount", "gstRate", "gstAmount", "totalPrice", "currency": "INR", "status", "bookedAt", "updatedAt", "event": { ... } } } }`.
- **Errors**: `401` (`20001`/`20002`/`20003`), `403` (`20006` `FORBIDDEN`), `404` (`40001` `EVENT_NOT_FOUND`, `40007` `TICKET_CLASS_NOT_FOUND`), `400` (`40004` `EVENT_ALREADY_STARTED`, `50007` `TICKET_CLASS_REQUIRED`), `409` (`40005` `EVENT_SOLD_OUT`, `50002` `INSUFFICIENT_SEATS`), `422` (`10008` `VALIDATION_ERROR`).

#### `GET /api/bookings/me` (Authenticated)

Lists only the authenticated user's bookings (ordered by `bookedAt` descending), including each booking's associated event details and verifiable QR pass credentials (`qrPayload`, `qrCodeDataUrl` for confirmed bookings; `null` for cancelled bookings) without exposing any other user's data.

- **Success (`200 OK`)**: `{ "success": true, "data": { "bookings": [ ... ] } }`.

#### `GET /api/bookings/:id/ticket` (Authenticated, Booking Owner Only)

Returns the single downloadable pass payload for a confirmed booking, containing event metadata, primary event image URL (`primaryImageUrl`), ticket class & quantity, INR pricing/GST breakdown, and the matching HMAC-signed QR payload (`qrPayload`) + PNG QR code data URL (`qrCodeDataUrl`) with zero user PII. Multi-ticket bookings return one consolidated pass covering all seats (`tickets` count).

- **Success (`200 OK`)**: `{ "success": true, "data": { "ticket": { "bookingId", "eventId", "eventCode", "eventName", "venue", "category", "eventStart", "googleMapsUrl", "bookedAt", "status", "ticketClassId", "ticketClassName", "tickets", "unitPrice", "baseAmount", "gstRate", "gstAmount", "totalPrice", "currency", "primaryImageUrl", "qrPayload", "qrCodeDataUrl" } } }`.
- **Errors**: `401` (`20001`/`20002`/`20003`), `403` (`50006` `BOOKING_OWNERSHIP_REQUIRED`), `404` (`50001` `BOOKING_NOT_FOUND`), `409` (`50008` `TICKET_UNAVAILABLE_FOR_CANCELLED_BOOKING`), `422` (`10008` `VALIDATION_ERROR`).

#### `POST /api/bookings/:id/cancel` (Authenticated, Booking Owner Only)

Atomically cancels a confirmed booking inside a PostgreSQL transaction before the event starts and restores its booked seats to the event exactly once.

- **Behavior**:
  - Locks the booking row (`FOR UPDATE`), verifies ownership (`userId === req.user.id`), confirms the booking is not already cancelled, locks the associated event row (`FOR UPDATE`), and verifies `eventStart > now`.
  - Transitions `bookings.status` from `'confirmed'` to `'cancelled'` and increments `events.available_seats` by `booking.tickets` in the same transaction.
- **Success (`200 OK`)**: `{ "success": true, "data": { "booking": { ... "status": "cancelled", "event": { ... } } } }`.
- **Errors**: `401` (`20001`/`20002`/`20003`), `403` (`50006` `BOOKING_OWNERSHIP_REQUIRED`), `404` (`50001` `BOOKING_NOT_FOUND`), `400` (`50005` `CANCELLATION_WINDOW_CLOSED`), `409` (`50004` `BOOKING_ALREADY_CANCELLED`, `50012` `CANNOT_CANCEL_CHECKED_IN_BOOKING`), `422` (`10008` `VALIDATION_ERROR`).

### V. Event Staff & Ticket Check-In Endpoints

#### Admin Staff Management (Admin Only)

- `POST /api/staff` — Create an `event_staff` account (`name`, `email`, `password`, optional `eventIds`).
- `GET /api/staff` — List all `event_staff` accounts and their assigned events.
- `GET /api/staff/:staffId` — Retrieve one `event_staff` account and assigned events.
- `PATCH /api/staff/:staffId` — Update staff `name`, optional `password`, or `eventIds`.
- `PUT /api/staff/:staffId/events` — Replace assigned `eventIds` for a staff member.
- `POST /api/staff/:staffId/events` — Assign a staff member to `{ eventId }`.
- `DELETE /api/staff/:staffId/events/:eventId` — Unassign a staff member from an event.
- `DELETE /api/staff/:staffId` — Delete an `event_staff` account.

#### Event Staff Check-In Operations (`event_staff` Only)

- `GET /api/staff/events` — List only the events assigned to the authenticated `event_staff` user with check-in counts.
- `GET /api/staff/events/:eventId` — Retrieve one assigned event (returns `403` `30006` `STAFF_NOT_ASSIGNED_TO_EVENT` for unassigned events).
- `POST /api/staff/tickets/verify` — Verify an HMAC-signed ticket QR payload (`{ qrData, eventId? }`), checking booking existence, assigned event authorization, and returning `verificationStatus` (`valid`, `already_checked_in`, or `cancelled`) with attendee/booking details.
- `POST /api/staff/tickets/check-in` — Atomically mark a confirmed booking as `checked_in` inside a PostgreSQL transaction (`SELECT ... FOR UPDATE`), storing `checkedInAt` and `checkedInBy`. Rejects invalid QRs (`400` `50009`), unassigned events (`403` `30006`), cancelled bookings (`409` `50011`), and duplicate/concurrent check-ins (`409` `50010`).

### VI. Ticket Splitting & Sharing Endpoints (`user` Only)

Transfers use an immediate atomic ownership-transfer workflow (`status: "accepted"`) inside a PostgreSQL `FOR UPDATE` transaction. Splitting preserves the original booking's `totalPrice` and GST breakdown, rotates `qrVersion` on each transferred ticket to immediately invalidate the prior owner's QR code (and invalidates the consolidated `v1` booking QR), and supports re-sharing by recipients.

- `POST /api/bookings/:id/split` — Atomically splits `{ ticketIds, recipientEmail }` to an existing standard `user` account (rejects self-sharing, non-owners, cancelled/checked-in/started-event tickets, and non-user recipients).
- `GET /api/tickets/recipients/search?q=<partial>&limit=8` — Case-insensitive partial email search over registered `user` accounts (excluding self).
- `GET /api/tickets/recipients/recent` — Returns the last 3 unique recipient emails from the authenticated user's own transfer history.
- `GET /api/tickets/transfers/sent` — Lists tickets shared by the authenticated user.
- `GET /api/tickets/transfers/received` — Lists tickets received by the authenticated user.
- `GET /api/tickets/received` — Lists received tickets grouped by booking with `originalOwner`, `sharedBy`, transfer status/date, and individual `v2` QR passes.
- `GET /api/tickets/:ticketId/pass` — Returns an individual downloadable pass for any ticket currently owned by the authenticated user.
