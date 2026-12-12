# Event Ticket Booking System (Billet)

A full-stack Event Ticket Booking System built with **Node.js**, **TypeScript**, **Express**, **PostgreSQL (Neon)**, **Prisma ORM**, **Redis**, **React**, **Vite**, and **Tailwind CSS**.

**Live Deployment:** [Billet](https://incubyte-event-booking-system.vercel.app/) || **Video Demo:** [YouTube](https://www.youtube.com/watch?v=JqeQc6DfdE8)

### Try It Live (Demo Accounts)

| Role | Login Endpoint | Email | Password |
| --- | --- | --- | --- |
| **Admin** | [https://incubyte-event-booking-system.vercel.app/admin/login](https://incubyte-event-booking-system.vercel.app/admin/login) | `john.admin@billet.com` | `Password123!` |
| **Event Staff** | [https://incubyte-event-booking-system.vercel.app/admin/login](https://incubyte-event-booking-system.vercel.app/admin/login) | `alice.staff@billet.com` | `Password123!` |
| **User** | [https://incubyte-event-booking-system.vercel.app/login](https://incubyte-event-booking-system.vercel.app/login) | `bob.clark@billet.com` | `Password123!` |

---

## Project Structure

```text
.
├── Backend/          # Node.js + TypeScript + Express + Prisma + Redis API
├── Frontend/         # React + TypeScript + Vite + Tailwind CSS SPA
├── Docs/             # Architecture, ER Schema, Journey, Assessment PDF, Instructions & Todo
├── Screenshots/      # Curated Light Mode & Dark Mode UI walkthrough captures
├── .gitignore
└── README.md
```

---

## Documentation (`Docs/`)

| Document | Summary |
| --- | --- |
| [`Docs/journey.md`](Docs/journey.md) | Personal development journey explaining how the assessment was decomposed, stack choices, backend-first TDD workflow, feature iterations, and manual review/verification findings. |
| [`Docs/Database-Schema.md`](Docs/Database-Schema.md) | Full PostgreSQL relational schema documentation across all 9 tables, check constraints, triggers (`ON DELETE RESTRICT`, ticket limits), and a Mermaid ER diagram. |
| [`Docs/Backend-Architecture.md`](Docs/Backend-Architecture.md) | Technical backend architecture covering the Express/Prisma/Redis stack, module directory layout, REST API contracts, authentication, and error handling. |
| [`Docs/Todo.md`](Docs/Todo.md) | Module-by-module implementation roadmap and checklist tracking backend, frontend, QR check-in, ticket splitting, and quality milestones. |
| [`Docs/instruction.md`](Docs/instruction.md) | Engineering rules enforcing Test-Driven Development (TDD), SOLID principles, database-first schema changes, and error catalog conventions. |
| [`Docs/Event Ticket Booking System Incubyte Assessment.pdf`](Docs/Event%20Ticket%20Booking%20System%20Incubyte%20Assessment.pdf) | Original Incubyte problem statement and assessment specification. |

---

## Feature Walkthrough & UI Showcase

> All screenshots below automatically adapt to your GitHub Light/Dark theme so **only one theme is displayed at a time**. You can switch your GitHub Appearance setting, or use the **Alternate Theme Toggle** at the bottom of this showcase to inspect the opposite theme.

### 1. Event Discovery, Hype & Urgency Badges

Browse upcoming events with primary image previews, lowest available INR ticket price (`Book @ ₹... INR`), color-coded `Reserve Pass` urgency indicators (`<50%`, Amber `>=50%`, Rose `>=90%` filled), and live Hype counters.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/dark-mode/Events-list.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/light-mode/Events-list.png" />
  <img alt="Events Discovery List" src="Screenshots/light-mode/Events-list.png" />
</picture>

### 2. Multi-Criteria Filtering & Hype Sorting Modal

Filter upcoming shows by event name, venue, category, date range, or price ceiling, and rank events by `Upcoming Date` or `Most Hyped` (`24h`, `3d`, `7d` intervals) from a dedicated filter modal.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/dark-mode/Filters.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/light-mode/Filters.png" />
  <img alt="Filters and Hype Sort Modal" src="Screenshots/light-mode/Filters.png" />
</picture>

### 3. Event Details Modal

Inspect the complete image carousel, event description, Google Maps venue link, available seat counts, GST rate, and per-tier breakdown while keeping internal IDs and fill percentages hidden from attendees.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/dark-mode/Event-Details.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/light-mode/Event-Details.png" />
  <img alt="Event Details Modal" src="Screenshots/light-mode/Event-Details.png" />
</picture>

### 4. Ticket Checkout (INR + GST Pricing)

Select a ticket tier (e.g., VIP or Standard), adjust ticket quantity within per-booking limits, and preview paise-accurate INR subtotal + GST breakdown before atomic seat reservation.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/dark-mode/Booking.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/light-mode/Booking.png" />
  <img alt="Ticket Booking Checkout Modal" src="Screenshots/light-mode/Booking.png" />
</picture>

### 5. My Bookings & Downloadable QR Passes

View confirmed, cancelled, and received passes, inspect signed QR tickets, download ticket passes, and track split ownership (`Owned X of Y`).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/dark-mode/My-Bookings.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/light-mode/My-Bookings.png" />
  <img alt="My Bookings Ledger and QR Passes" src="Screenshots/light-mode/My-Bookings.png" />
</picture>

### 6. Ticket Splitting & Email Sharing

Select individual seats from a booking, pick from the last 3 recent recipients or search registered users with a 500 ms debounced lookup, and transfer ticket ownership atomically—invalidating previous QR passes and rotating individual QR versions.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/dark-mode/Split-Tickets.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/light-mode/Split-Tickets.png" />
  <img alt="Split and Share Tickets Modal" src="Screenshots/light-mode/Split-Tickets.png" />
</picture>

### 7. Operations Portal & Staff QR Check-In

Event Staff log in via the dedicated Operations Portal (`/staff/login`) to scan attendee QR codes via live camera or manual payload entry and mark attendance atomically once.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/dark-mode/Staff-Scan.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/light-mode/Staff-Scan.png" />
  <img alt="Staff QR Scanner and Check-In Dashboard" src="Screenshots/light-mode/Staff-Scan.png" />
</picture>

### 8. Admin Studio & Staff Assignment

Administrators sign in via `/admin/login` to manage upcoming events, multi-tier pricing, GST, Cloudinary image galleries, and Event Staff accounts with explicit event assignments.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/dark-mode/Admin-Studio-Events.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/light-mode/Admin-Studio-Events.png" />
  <img alt="Admin Studio Events Management" src="Screenshots/light-mode/Admin-Studio-Events.png" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/dark-mode/Admin-Studio-Staff-Mangement.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/light-mode/Admin-Studio-Staff-Mangement.png" />
  <img alt="Admin Studio Staff Management" src="Screenshots/light-mode/Admin-Studio-Staff-Mangement.png" />
</picture>

<details>
<summary>Toggle Theme Preview — Switch to Alternate Theme Screenshots (Dark / Light)</summary>

> Expanding this toggle renders the **opposite** theme relative to your active GitHub color mode so only one theme gallery is shown here at a time.

#### Events Discovery
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/light-mode/Events-list.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/dark-mode/Events-list.png" />
  <img alt="Events Discovery List (Alternate Theme)" src="Screenshots/dark-mode/Events-list.png" />
</picture>

#### Filter & Hype Sort Modal
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/light-mode/Filters.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/dark-mode/Filters.png" />
  <img alt="Filters Modal (Alternate Theme)" src="Screenshots/dark-mode/Filters.png" />
</picture>

#### Event Details Modal
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/light-mode/Event-Details.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/dark-mode/Event-Details.png" />
  <img alt="Event Details Modal (Alternate Theme)" src="Screenshots/dark-mode/Event-Details.png" />
</picture>

#### Booking Checkout
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/light-mode/Booking.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/dark-mode/Booking.png" />
  <img alt="Booking Checkout Modal (Alternate Theme)" src="Screenshots/dark-mode/Booking.png" />
</picture>

#### My Bookings
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/light-mode/My-Bookings.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/dark-mode/My-Bookings.png" />
  <img alt="My Bookings (Alternate Theme)" src="Screenshots/dark-mode/My-Bookings.png" />
</picture>

#### Split & Share Tickets
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/light-mode/Split-Tickets.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/dark-mode/Split-Tickets.png" />
  <img alt="Split Tickets Modal (Alternate Theme)" src="Screenshots/dark-mode/Split-Tickets.png" />
</picture>

#### Staff QR Check-In
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/light-mode/Staff-Scan.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/dark-mode/Staff-Scan.png" />
  <img alt="Staff QR Check-In (Alternate Theme)" src="Screenshots/dark-mode/Staff-Scan.png" />
</picture>

#### Admin Studio (Events & Staff Management)
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/light-mode/Admin-Studio-Events.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/dark-mode/Admin-Studio-Events.png" />
  <img alt="Admin Studio Events (Alternate Theme)" src="Screenshots/dark-mode/Admin-Studio-Events.png" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Screenshots/light-mode/Admin-Studio-Staff-Mangement.png" />
  <source media="(prefers-color-scheme: light)" srcset="Screenshots/dark-mode/Admin-Studio-Staff-Mangement.png" />
  <img alt="Admin Studio Staff Management (Alternate Theme)" src="Screenshots/dark-mode/Admin-Studio-Staff-Mangement.png" />
</picture>

</details>

### Downloaded Ticket 
<picture>
 <img alt="Downloaded Ticket" src="Screenshots/downloads/Downloaded-Ticket.png" />
</picture>

---

## Prerequisites

- **Node.js** (v20+ recommended; verified with v24.19.0)
- **npm** (v10+ recommended)
- **Neon PostgreSQL** database (connection strings for development and testing)
- **Redis** instance (`REDIS_URL` for JWT refresh rotation & logout blacklisting; falls back cleanly in-memory when omitted)

## Environment Variables

Copy the example environment files and configure your Neon connection strings, Redis URL, and JWT secrets:

- **Backend**: Copy `Backend/.env.example` to `Backend/.env` and set:
  - `PORT` (default `5000`)
  - `NODE_ENV` (`development`)
  - `CORS_ORIGIN` (default `http://localhost:5173`)
  - `DATABASE_URL` (Neon PostgreSQL connection string with `?sslmode=require`)
  - `TEST_DATABASE_URL` (separate Neon database/branch connection string for automated tests)
  - `REDIS_URL` (Redis connection URL for token blacklisting)
  - `JWT_SECRET` (random secret string, minimum 16 characters; 32+ recommended)
  - `JWT_EXPIRES_IN` (access token TTL, default `1d`)
  - `JWT_REFRESH_EXPIRES_IN` (refresh token TTL, default `7d`)
- **Frontend**: Copy `Frontend/.env.example` to `Frontend/.env` and set:
  - `VITE_API_BASE_URL` (default `http://localhost:5000/api`)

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

---

## AI Usage & Development Workflow

AI tools were used intentionally across distinct engineering phases while keeping human review, architecture, and test verification in the loop:

- **ChatGPT**: Used for requirement analysis, module decomposition, and authoring the planning and instruction artifacts ([`Docs/Todo.md`](Docs/Todo.md), [`Docs/instruction.md`](Docs/instruction.md), and [`Docs/journey.md`](Docs/journey.md)).
- **Antigravity (Gemini)**: Used as the primary coding agent across **4 separate chats** for optimal context and token utilization—implementing backend modules, database migrations, frontend components, and automated tests following TDD and SOLID principles.
- **Claude**: Used to generate the PostgreSQL Entity-Relationship (ER) diagram and relational schema descriptions in [`Docs/Database-Schema.md`](Docs/Database-Schema.md).
