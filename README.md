# Event Ticket Booking System

A full-stack Event Ticket Booking System built with Node.js, TypeScript, Express, PostgreSQL (Neon), Prisma ORM, React, Vite, and Tailwind CSS.

> **Current Status:** Module 2 (Database Model and Constraints) completed.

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

Copy the example environment files and configure your Neon connection strings:

- **Backend**: Copy `Backend/.env.example` to `Backend/.env` and set:
  - `PORT` (default `5000`)
  - `NODE_ENV` (`development`)
  - `CORS_ORIGIN` (default `http://localhost:5173`)
  - `DATABASE_URL` (Neon PostgreSQL connection string with `?sslmode=require`)
  - `TEST_DATABASE_URL` (separate Neon database/branch connection string for automated tests)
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
- `npm test` — Run Jest & Supertest test suite
- `npm run lint` — Run ESLint
- `npm run format:check` — Verify Prettier formatting

## Database Design & Constraints

The PostgreSQL schema ([`Backend/prisma/schema.sql`](Backend/prisma/schema.sql) and [`Backend/prisma/schema.prisma`](Backend/prisma/schema.prisma)) defines three core models:

- **User (`users`)**: UUID primary key, non-empty `name` and `email`, case-insensitive unique email index (`users_email_unique` on `LOWER(email)`), `password_hash`, and `role` (`'user'` or `'admin'`).
- **Event (`events`)**: UUID primary key, unique `event_code`, non-empty `name`, `venue`, and `category`, `event_start` timestamp, `ticket_price >= 0`, and `available_seats >= 0`.
- **Booking (`bookings`)**: UUID primary key, `user_id` and `event_id` foreign keys, `tickets > 0`, `total_price >= 0`, `booked_at` timestamp, and `status` (`'confirmed'` or `'cancelled'`).

### Safe Event-Deletion Policy

Both `bookings.user_id` and `bookings.event_id` use **`ON DELETE RESTRICT`** (`bookings_user_fk` and `bookings_event_fk`). An event that has any existing bookings (confirmed or cancelled) **cannot be deleted**, preventing orphaned booking records or loss of historical booking/pricing data. Events with no bookings can be deleted safely. In the API layer, attempting to delete an event with existing bookings will return `409 Conflict` with custom error code `EVENT_HAS_BOOKINGS`.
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

Both `bookings.user_id` and `bookings.event_id` use **`ON DELETE RESTRICT`** (`bookings_user_fk` and `bookings_event_fk`). An event that has any existing bookings (confirmed or cancelled) **cannot be deleted**, preventing orphaned booking records or loss of historical booking/pricing data. Events with no bookings can be deleted safely. In the API layer, attempting to delete an event with existing bookings will return `409 Conflict` with custom error code `EVENT_HAS_BOOKINGS`.
