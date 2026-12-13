import { describe, it, expect } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { setupTestContext } from './helpers/testContext.js';
import { config } from '../src/config.js';

const ctx = setupTestContext();

const validUser = { name: 'Asha Rao', email: 'asha@example.com', password: 'secret123' };

const register = (body) => request(ctx.app).post('/api/auth/register').send(body);
const login = (body) => request(ctx.app).post('/api/auth/login').send(body);

describe('POST /api/auth/register', () => {
  it('creates a user and returns a JWT plus the public user profile', async () => {
    const res = await register(validUser);

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({
      id: expect.any(Number),
      name: 'Asha Rao',
      email: 'asha@example.com',
      role: 'user',
    });
    const payload = jwt.verify(res.body.token, config.jwtSecret);
    expect(payload.sub).toBe(res.body.user.id);
    expect(payload.role).toBe('user');
  });

  it('stores a password hash, never the plain password', async () => {
    await register(validUser);
    const { rows } = await ctx.pool.query('SELECT password_hash FROM users');
    expect(rows[0].password_hash).not.toBe(validUser.password);
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/);
  });

  it('normalises the email (trimmed, lower-case)', async () => {
    const res = await register({ ...validUser, email: '  ASHA@Example.COM ' });
    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('asha@example.com');
  });

  it('never lets a user register themselves as an admin', async () => {
    const res = await register({ ...validUser, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');
  });

  it('rejects a duplicate email with 409', async () => {
    await register(validUser);
    const res = await register({ ...validUser, email: 'ASHA@example.com' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already registered/i);
  });

  it.each([
    [{ ...validUser, name: '' }, 'name'],
    [{ ...validUser, email: 'not-an-email' }, 'email'],
    [{ ...validUser, password: '123' }, 'password'],
    [{}, 'name'],
  ])('rejects invalid input %#', async (body, field) => {
    const res = await register(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid/i);
    expect(res.body.details).toHaveProperty(field);
  });
});

describe('POST /api/auth/login', () => {
  it('returns a token for valid credentials', async () => {
    await register(validUser);
    const res = await login({ email: 'Asha@example.com', password: 'secret123' });

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'asha@example.com', role: 'user' });
    expect(jwt.verify(res.body.token, config.jwtSecret).sub).toBe(res.body.user.id);
  });

  it('rejects a wrong password with 401', async () => {
    await register(validUser);
    const res = await login({ email: validUser.email, password: 'wrong-password' });
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid email or password/i);
  });

  it('rejects an unknown email with the same 401 message', async () => {
    const res = await login({ email: 'ghost@example.com', password: 'whatever' });
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid email or password/i);
  });

  it('rejects a request without credentials with 400', async () => {
    const res = await login({});
    expect(res.status).toBe(400);
  });
});
