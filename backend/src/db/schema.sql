-- Database schema for the Event Ticket Booking System.
-- The script is idempotent so it can be run on every start-up / test run.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(10)  NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS events (
  id              SERIAL PRIMARY KEY,
  code            VARCHAR(30)    NOT NULL UNIQUE,
  name            VARCHAR(150)   NOT NULL,
  venue           VARCHAR(150)   NOT NULL,
  category        VARCHAR(20)    NOT NULL,
  starts_at       TIMESTAMPTZ    NOT NULL,
  price           NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  seats_available INTEGER        NOT NULL CHECK (seats_available >= 0),
  created_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_starts_at ON events (starts_at);

CREATE TABLE IF NOT EXISTS bookings (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  event_id     INTEGER        NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  tickets      INTEGER        NOT NULL CHECK (tickets >= 1),
  total_price  NUMERIC(12, 2) NOT NULL CHECK (total_price >= 0),
  status       VARCHAR(10)    NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  booked_at    TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  cancelled_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings (user_id);
