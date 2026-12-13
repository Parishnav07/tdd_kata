import { describe, it, expect } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { setupTestContext } from './helpers/testContext.js';
import { ensureAdmin } from '../src/db/seedAdmin.js';

const ctx = setupTestContext();

describe('robustness', () => {
  it('answers malformed JSON with a clear 400', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/not valid JSON/i);
  });

  it('returns 409 (not 500) when the same email registers twice at once', async () => {
    const body = { name: 'Twin', email: 'twin@example.com', password: 'secret123' };
    const results = await Promise.all([
      request(ctx.app).post('/api/auth/register').send(body),
      request(ctx.app).post('/api/auth/register').send(body),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });
});

describe('ensureAdmin (seed script)', () => {
  const admin = { name: 'Site Admin', email: 'Admin@Example.com', password: 'Admin@123' };

  it('creates an admin account that can log in', async () => {
    await ensureAdmin(ctx.pool, admin);

    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'Admin@123' });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('admin');
  });

  it('promotes an existing user and resets the password, without duplicating', async () => {
    await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Existing', email: 'admin@example.com', password: 'old-password' });

    await ensureAdmin(ctx.pool, admin);

    const { rows } = await ctx.pool.query('SELECT role, password_hash FROM users');
    expect(rows).toHaveLength(1);
    expect(rows[0].role).toBe('admin');
    expect(await bcrypt.compare('Admin@123', rows[0].password_hash)).toBe(true);
  });

  it('refuses to seed without an email or with a short password', async () => {
    await expect(ensureAdmin(ctx.pool, { ...admin, email: '' })).rejects.toThrow(/email/i);
    await expect(ensureAdmin(ctx.pool, { ...admin, password: '123' })).rejects.toThrow(/password/i);
  });
});
