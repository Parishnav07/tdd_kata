/**
 * Shared test harness: one pool + app per test file, a clean database before
 * every test, and small helpers for creating users and tokens.
 */
import { inject, beforeAll, beforeEach, afterAll } from 'vitest';
import pg from 'pg';
import { migrate } from '../../src/db/migrate.js';
import { createApp } from '../../src/app.js';

export function setupTestContext() {
  const ctx = {};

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

  return ctx;
}
