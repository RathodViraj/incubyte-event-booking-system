# Event Ticket Booking System

A full-stack Event Ticket Booking System built with Node.js, TypeScript, Express, PostgreSQL (Neon), Prisma ORM, React, Vite, and Tailwind CSS.

> **Current Status:** Module 4 (Authentication module) implemented and verified.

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

- **User (`users`)**: UUID primary key, non-empty `name` and `email`, case-insensitive unique email index (`users_email_unique` on `LOWER(email)`), `password_hash`, and `role` (`'user'` or `'admin'`).
- **Event (`events`)**: UUID primary key, unique `event_code`, non-empty `name`, `venue`, and `category`, `event_start` timestamp, `ticket_price >= 0`, and `available_seats >= 0`.
- **Booking (`bookings`)**: UUID primary key, `user_id` and `event_id` foreign keys, `tickets > 0`, `total_price >= 0`, `booked_at` timestamp, and `status` (`'confirmed'` or `'cancelled'`).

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

### `POST /api/auth/login`

Authenticates an existing user and returns a signed JWT.

- **Request Body**:
  ```json
  {
    "email": "alice@example.com",
    "password": "Password123!"
  }
  ```
- **Success (`200 OK`)**: Returns `{ "success": true, "data": { "user": { ... }, "token": "<jwt>" } }`.
- **Errors**: `401` (`20010` `INVALID_CREDENTIALS`), `422` (`10008` `VALIDATION_ERROR`).

### Using Bearer Tokens on Protected Routes

Include the JWT in the `Authorization` header:

```http
Authorization: Bearer <jwt>
```

- **Authentication errors (`401`)**: `20001` (`NO_TOKEN_PROVIDED`), `20002` (`INVALID_AUTH_TOKEN`), `20003` (`TOKEN_EXPIRED`).
- **Authorization errors (`403`)**: `20007` (`ADMIN_ONLY_ROUTE`) for admin-only routes accessed by standard users, `20006` (`FORBIDDEN`) for other role mismatches.
