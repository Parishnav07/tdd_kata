# 🎟️ Encore: Event Ticket Booking System

Encore is a full-stack ticket booking app with a **Node.js/Express + PostgreSQL REST API** and a **React + Tailwind single-page app**. Users register, browse and search upcoming events, book tickets and cancel bookings. Admins create, edit and delete events and add seats.

The project was built test-first. The git history follows a **Red → Green → Refactor** rhythm: every feature starts with a `test: … (RED)` commit of failing specs, followed by a `feat: … (GREEN)` commit that makes them pass.

![Events dashboard](docs/screenshots/02-events-dashboard.png)

---

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [API reference](#api-reference)
- [Business rules and how they are enforced](#business-rules-and-how-they-are-enforced)
- [Running locally](#running-locally)
- [Testing](#testing)
- [Test report](#test-report)
- [Screenshots](#screenshots)
- [My AI Usage](#my-ai-usage)

---

## Features

**Customers**
- Register and log in (JWT, bcrypt-hashed passwords).
- Dashboard of upcoming events, colour-themed by category.
- Search and filter by name, venue, category, date range and price range.
- **Book** button with a ticket stepper and running total. The button is disabled, with the reason shown ("Sold out" / "Event started"), when booking isn't possible.
- **My Bookings** page with status badges and a **Cancel** button (with a confirmation step) on bookings that can still be cancelled.

**Admins**
- Admin console with stats, every event (past ones too), and create / edit / delete / add-seats actions.
- Field validation, plus clear server errors in the form (for example `An event with code 'NEON-NIGHTS' already exists`).

**Quality**
- 90 backend tests run against a **real PostgreSQL server**, not an in-memory fake (≈95% statement coverage).
- 50 frontend tests with Testing Library (≈88% coverage).
- Responsive layout (see the mobile screenshot), accessible dialogs, labelled form fields and toast notifications.

---

## Architecture

```
.
├── backend/                 Express 5 REST API (ES modules)
│   ├── src/
│   │   ├── app.js           Composition root: wires repositories → services → routes
│   │   ├── server.js        Starts the HTTP server (runs migrations first)
│   │   ├── config.js        All environment variables in one place
│   │   ├── errors.js        Domain errors (ValidationError, ConflictError, …)
│   │   ├── db/              Pool, idempotent schema.sql, migrate, transaction helper, admin seed
│   │   ├── middleware/      authenticate (JWT), requireAdmin, JSON error handler
│   │   ├── validation/      Small rule toolkit + event / search validators
│   │   ├── repositories/    The only code that knows SQL (users, events, bookings)
│   │   ├── services/        Business rules (auth, events, bookings, tokens)
│   │   └── routes/          Thin HTTP adapters
│   ├── scripts/             Dev database (embedded Postgres) + demo data seed
│   └── tests/               Supertest integration specs against real Postgres
├── frontend/                React 19 + Vite + Tailwind v4 SPA
│   └── src/
│       ├── api/             fetch wrapper (ApiError, bearer token) + endpoint functions
│       ├── context/         AuthContext (session), ToastContext
│       ├── components/      EventCard, BookingDialog, EventFormDialog, Modal, …
│       ├── pages/           Login, Register, Events, MyBookings, Admin
│       └── utils/           Booking-rule helpers, formatting, category themes
└── docs/                    Screenshots and test reports
```

**Design choices**

- **Layered and dependency-injected.** Routes only translate HTTP. Services hold the business rules and throw domain errors. Repositories own the SQL. `createApp({ pool })` receives its database, so tests run the real wiring against a test database (Dependency Inversion, Single Responsibility).
- **Repositories accept a pool or a transaction client**, so the same code runs inside and outside transactions.
- **Errors are centralised.** One middleware maps domain errors to `{ error, details? }` with the right status code: 400 validation, 401 unauthenticated, 403 forbidden, 404 not found, 409 conflict.
- **Admins can't self-register.** The register endpoint ignores `role`. The first admin is created with `npm run seed:admin`.

### Data model

| Table | Key columns |
| --- | --- |
| `users` | `id`, `name`, `email` (unique), `password_hash`, `role` (`user`/`admin`) |
| `events` | `id`, `code` (**unique**), `name`, `venue`, `category`, `starts_at`, `price`, `seats_available` (≥ 0) |
| `bookings` | `id`, `user_id`, `event_id`, `tickets` (≥ 1), `total_price`, `status` (`confirmed`/`cancelled`), `booked_at`, `cancelled_at` |

---

## API reference

Every endpoint except `/api/auth/*` and `/api/health` needs `Authorization: Bearer <token>`.

| Method | Path | Who | Body / query | Success |
| --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | public | `{ name, email, password }` | `201 { token, user }` |
| POST | `/api/auth/login` | public | `{ email, password }` | `200 { token, user }` |
| GET | `/api/events` | user | – | `200 [event]` (upcoming, soonest first) |
| GET | `/api/events/search` | user | `?name&venue&category&from&to&minPrice&maxPrice` | `200 [event]` |
| POST | `/api/events` | admin | `{ code, name, venue, category, startsAt, price, seatsAvailable }` | `201 event` |
| PUT | `/api/events/:id` | admin | any subset of the fields above | `200 event` |
| DELETE | `/api/events/:id` | admin | – | `204` |
| POST | `/api/events/:id/book` | user | `{ "tickets": 2 }` | `201 booking` |
| POST | `/api/events/:id/add-seats` | admin | `{ "seats": 50 }` | `200 event` |
| GET | `/api/bookings/me` | user | – | `200 [booking]` (newest first) |
| POST | `/api/bookings/:id/cancel` | booking owner | – | `200 booking` |

- `category` is one of `concert`, `conference`, `sports`, `theatre`, `comedy`, `other`.
- `name` and `venue` searches match partial text, case-insensitively.
- `from`/`to` are ISO dates. **Without `from`, search returns upcoming events only.**

Example error:

```json
{ "error": "Invalid event details", "details": { "price": "Ticket price must be a number of 0 or more" } }
```

---

## Business rules and how they are enforced

| Rule | Enforcement |
| --- | --- |
| **Unique event code** | `UNIQUE` constraint on `events.code`. Codes are normalised (trimmed, upper-case), so `rock-1` and `ROCK-1` clash. A violation becomes `409 An event with code 'X' already exists` on both create and update. |
| **Ticket count** | Must be an integer ≥ 1 (`"2"`, `1.5`, `0` and `null` are rejected) and ≤ seats available, otherwise `400` with a clear message. Seats don't change on rejection. |
| **No overselling** | Booking runs in one transaction that locks the event row with `SELECT … FOR UPDATE`. A test fires two bookings at the last seats at once and asserts that exactly one succeeds. |
| **No past events** | Booking an event whose start time has passed returns `400 … already started`. |
| **Booking record** | Stores user, event, tickets, `total_price` (computed in SQL as *current price × tickets*, so later price changes don't affect it), `booked_at` and `status`. |
| **Cancellation** | Only the booking's owner can cancel (`403` for others, admins included), only before the event starts (`400`), and only once (`409`, row-locked so concurrent cancels are safe). Cancelling sets `status = cancelled`, stamps `cancelled_at` and returns the tickets to the event. |

---

## Running locally

### Prerequisites

- **Node.js 20+** (developed on Node 22)
- **PostgreSQL 13+**, *or* nothing at all: `npm run db:dev` starts a real, embedded PostgreSQL server for you.

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # then edit DATABASE_URL / JWT_SECRET
```

**Option A: your own PostgreSQL.** Create a database (for example `createdb event_booking`) and point `DATABASE_URL` at it.

**Option B: no PostgreSQL installed.** In a separate terminal run:

```bash
npm run db:dev     # real PostgreSQL on port 5433 (data kept in backend/.dev-db)
```

and set `DATABASE_URL=postgres://postgres:postgres@localhost:5433/event_booking`.

Then:

```bash
npm run seed:admin   # creates the admin from ADMIN_EMAIL / ADMIN_PASSWORD in .env
npm run seed:demo    # optional: sample events
npm run dev          # API on http://localhost:4000 (applies the schema on start)
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173 (proxies /api to :4000)
```

Log in as the admin (`admin@example.com` / `Admin@123` with the example `.env`), or register a new customer account.

To build for production, run `npm run build`. Set `VITE_API_URL` when the API is hosted on a different origin, and set `CORS_ORIGIN` on the backend to match.

---

## Testing

```bash
cd backend  && npm test            # or: npm run test:coverage
cd frontend && npm test            # or: npm run test:coverage
```

- **Backend:** Vitest + Supertest. A global setup starts a throw-away **real PostgreSQL** with `embedded-postgres`, so no local database or credentials are needed. Tables are truncated before each test. To use an existing database instead, set `TEST_DATABASE_URL`.
- **Frontend:** Vitest + jsdom + React Testing Library + user-event. The API module is mocked at its boundary.

> **Windows note:** run the tests from a path with an upper-case drive letter (`E:\…`, not `e:\…`). Vitest can otherwise load itself twice and report *"failed to find the runner"*.

## Test report

Full verbose output with coverage tables: [docs/test-report/backend.txt](docs/test-report/backend.txt) and [docs/test-report/frontend.txt](docs/test-report/frontend.txt).

| Suite | Test files | Tests | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- | --- | --- |
| Backend (real PostgreSQL) | 7 | **90 passed** | 95.0% | 91.0% | 98.2% | 94.8% |
| Frontend | 10 | **50 passed** | 88.5% | 87.1% | 82.4% | 90.5% |

---

## Screenshots

| | |
| --- | --- |
| **Register** ![](docs/screenshots/01-register.png) | **Events dashboard** ![](docs/screenshots/02-events-dashboard.png) |
| **Booking dialog** ![](docs/screenshots/03-booking-dialog.png) | **Booking confirmed** ![](docs/screenshots/04-booking-confirmed.png) |
| **Search & filters** ![](docs/screenshots/05-search.png) | **Cancel confirmation** ![](docs/screenshots/06-cancel-confirm.png) |
| **My bookings** ![](docs/screenshots/07-my-bookings.png) | **Admin console** ![](docs/screenshots/08-admin-console.png) |
| **Duplicate code rejected** ![](docs/screenshots/09-admin-duplicate-code.png) | **Add seats** ![](docs/screenshots/10-admin-add-seats.png) |

<p align="center"><b>Mobile</b><br><img src="docs/screenshots/11-mobile.png" width="320" alt="Mobile view"></p>

---

## My AI Usage

### Tools used

- **Claude Code** (Anthropic's agentic coding assistant, VS Code extension, model *Claude Opus 5.5*). It is the only AI tool used in this project. The complete, unedited session is in [`prompts/`](prompts/).

### How I used it

- **System design.** I gave Claude Code the full kata brief and asked it to design the system. It proposed the layered architecture (routes → services → repositories), the schema, the status-code conventions, and decisions such as row locking for bookings and seeding admins instead of allowing self-registration as admin.
- **TDD workflow.** For each feature, Claude wrote the failing specs first. I ran them to confirm they failed and committed them as `RED`. It then wrote the implementation, the suite was run again, and the passing state was committed as `GREEN`. Small refactors (shared search query, `formatCurrency`, removing dead code) were folded in once tests were green.
- **Test infrastructure.** Claude suggested `embedded-postgres` so the test suite runs against a real PostgreSQL server without local credentials. The same package powers `npm run db:dev`.
- **Debugging.** Claude diagnosed several failures from the test output:
  - Postgres couldn't infer a type for a parameter used as both `int` and `numeric` (fixed with `$3::int`).
  - Mounting auth on all of `/api` turned unknown routes into 401s instead of 404s.
  - Tailwind v4 requires `@utility` rather than `@layer components` for classes composed with `@apply`.
  - Vitest loaded itself twice on Windows because of the lower-case drive letter.
- **UI and docs.** Claude generated the React components and Tailwind styling, scripted the screenshots with Playwright against the running app, and drafted this README.
- **Transparency.** Every commit made with AI help carries a `Co-Authored-By: Claude` trailer.

### Reflection

AI changed how I spent my time more than how much code got written. Delegating boilerplate (schema, Express wiring, form components) let me focus on reviewing behaviour: are the business rules right, are the error messages clear, what happens under concurrency? Writing the specs first turned out to be the best way to steer the assistant. A precise failing test is an unambiguous prompt, and a passing run is an objective check that the generated code does what I asked, rather than code that only *looks* right.

The limits were just as visible. The assistant's first attempts weren't always correct (the SQL type error and the 401-vs-404 routing bug were both its own mistakes), and only running the tests caught them. It also can't decide on its own what the product should do in ambiguous cases, such as whether search should include past events or whether admins may cancel other people's bookings. Those were explicit decisions I had to make and document. My takeaway: AI is a powerful accelerator when paired with a tight test feedback loop and careful human review, and a liability without them.
