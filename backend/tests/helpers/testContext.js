/**
 * Shared test harness: one pool + app per test file, a clean database before
 * every test, and small helpers for creating users, tokens and events.
 */
import { inject, beforeAll, beforeEach, afterAll } from 'vitest';
import pg from 'pg';
import jwt from 'jsonwebtoken';
import { migrate } from '../../src/db/migrate.js';
import { createApp } from '../../src/app.js';
import { config } from '../../src/config.js';

const DAY = 24 * 60 * 60 * 1000;

/** An ISO timestamp `days` from now (negative for the past). */
export const daysFromNow = (days) => new Date(Date.now() + days * DAY).toISOString();

/** A valid event payload; override any field per test. */
export const eventPayload = (overrides = {}) => ({
  code: 'ROCK-2027',
  name: 'Rock Night',
  venue: 'Arena One',
  category: 'concert',
  startsAt: daysFromNow(30),
  price: 49.5,
  seatsAvailable: 100,
  ...overrides,
});

export function setupTestContext() {
  const ctx = {};
  let userCounter = 0;

  beforeAll(async () => {
    ctx.pool = new pg.Pool({ connectionString: inject('databaseUrl') });
    await migrate(ctx.pool);
    ctx.app = createApp({ pool: ctx.pool });
  });

  beforeEach(async () => {
    await ctx.pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await ctx.pool.end();
  });

  /** Inserts a user directly and returns it with a ready-to-use bearer header. */
  ctx.createUser = async ({ role = 'user', name } = {}) => {
    userCounter += 1;
    const { rows } = await ctx.pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, 'not-a-real-hash', $3) RETURNING id, name, email, role`,
      [name ?? `${role} ${userCounter}`, `${role}${userCounter}@example.com`, role],
    );
    const user = rows[0];
    const token = jwt.sign({ sub: user.id, role: user.role, name: user.name }, config.jwtSecret);
    return { ...user, token, auth: { Authorization: `Bearer ${token}` } };
  };

  ctx.createAdmin = () => ctx.createUser({ role: 'admin' });

  /**
   * Inserts an event directly through SQL, bypassing validation, so tests can
   * set up states the API forbids (e.g. events in the past).
   */
  ctx.insertEvent = async (overrides = {}) => {
    const e = eventPayload(overrides);
    const { rows } = await ctx.pool.query(
      `INSERT INTO events (code, name, venue, category, starts_at, price, seats_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [e.code, e.name, e.venue, e.category, e.startsAt, e.price, e.seatsAvailable],
    );
    return { id: rows[0].id, ...e };
  };

  ctx.seatsOf = async (eventId) => {
    const { rows } = await ctx.pool.query('SELECT seats_available FROM events WHERE id = $1', [eventId]);
    return rows[0]?.seats_available;
  };

  return ctx;
}
