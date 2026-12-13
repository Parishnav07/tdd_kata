import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { setupTestContext } from './helpers/testContext.js';

const ctx = setupTestContext();

describe('Application wiring', () => {
  it('reports health and connects to the database', async () => {
    const res = await request(ctx.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });

    const { rows } = await ctx.pool.query('SELECT COUNT(*)::int AS n FROM users');
    expect(rows[0].n).toBe(0);
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const res = await request(ctx.app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/not found/i);
  });
});
