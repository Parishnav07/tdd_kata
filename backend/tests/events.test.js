import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { setupTestContext, eventPayload, daysFromNow } from './helpers/testContext.js';

const ctx = setupTestContext();

let admin;
let customer;

beforeEach(async () => {
  admin = await ctx.createAdmin();
  customer = await ctx.createUser();
});

const createEvent = (body, auth = admin.auth) => request(ctx.app).post('/api/events').set(auth).send(body);

describe('authentication on event endpoints', () => {
  it('rejects requests without a token with 401', async () => {
    const res = await request(ctx.app).get('/api/events');
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/authentication required/i);
  });

  it('rejects an invalid token with 401', async () => {
    const res = await request(ctx.app).get('/api/events').set('Authorization', 'Bearer not.a.jwt');
    expect(res.status).toBe(401);
  });
});

describe('POST /api/events', () => {
  it('lets an admin create an event', async () => {
    const payload = eventPayload();
    const res = await createEvent(payload);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: expect.any(Number),
      code: 'ROCK-2027',
      name: 'Rock Night',
      venue: 'Arena One',
      category: 'concert',
      startsAt: payload.startsAt,
      price: 49.5,
      seatsAvailable: 100,
    });
  });

  it('normalises the event code to trimmed upper-case', async () => {
    const res = await createEvent(eventPayload({ code: '  jazz-01 ' }));
    expect(res.status).toBe(201);
    expect(res.body.code).toBe('JAZZ-01');
  });

  it('forbids non-admin users with 403', async () => {
    const res = await createEvent(eventPayload(), customer.auth);
    expect(res.status).toBe(403);
    expect(await ctx.pool.query('SELECT 1 FROM events').then((r) => r.rowCount)).toBe(0);
  });

  it('rejects a duplicate event code (case-insensitive) with a clear 409', async () => {
    await createEvent(eventPayload({ code: 'ROCK-2027' }));
    const res = await createEvent(eventPayload({ code: 'rock-2027', name: 'Another' }));
    expect(res.status).toBe(409);
    expect(res.body.error).toBe("An event with code 'ROCK-2027' already exists");
  });

  it.each([
    ['code', { code: '' }],
    ['name', { name: '   ' }],
    ['venue', { venue: undefined }],
    ['category', { category: 'picnic' }],
    ['startsAt', { startsAt: 'tomorrow-ish' }],
    ['startsAt', { startsAt: daysFromNow(-1) }],
    ['price', { price: -5 }],
    ['price', { price: '10' }],
    ['seatsAvailable', { seatsAvailable: 2.5 }],
    ['seatsAvailable', { seatsAvailable: -1 }],
  ])('rejects an invalid %s with 400', async (field, override) => {
    const res = await createEvent(eventPayload(override));
    expect(res.status).toBe(400);
    expect(res.body.details).toHaveProperty(field);
  });
});

describe('GET /api/events', () => {
  it('lists only upcoming events, soonest first', async () => {
    await ctx.insertEvent({ code: 'LATER', startsAt: daysFromNow(20) });
    await ctx.insertEvent({ code: 'PAST', startsAt: daysFromNow(-2) });
    await ctx.insertEvent({ code: 'SOON', startsAt: daysFromNow(2) });

    const res = await request(ctx.app).get('/api/events').set(customer.auth);

    expect(res.status).toBe(200);
    expect(res.body.map((e) => e.code)).toEqual(['SOON', 'LATER']);
    expect(res.body[0]).toMatchObject({ price: 49.5, seatsAvailable: 100 });
  });
});

describe('PUT /api/events/:id', () => {
  it('lets an admin update some or all fields', async () => {
    const { id } = await ctx.insertEvent();
    const res = await request(ctx.app)
      .put(`/api/events/${id}`)
      .set(admin.auth)
      .send({ name: 'Rock Night Deluxe', price: 75 });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id, code: 'ROCK-2027', name: 'Rock Night Deluxe', price: 75 });
  });

  it('allows keeping the event its own code', async () => {
    const { id } = await ctx.insertEvent({ code: 'SAME' });
    const res = await request(ctx.app).put(`/api/events/${id}`).set(admin.auth).send({ code: 'same' });
    expect(res.status).toBe(200);
  });

  it('rejects changing the code to one used by another event with 409', async () => {
    await ctx.insertEvent({ code: 'TAKEN' });
    const { id } = await ctx.insertEvent({ code: 'MINE' });
    const res = await request(ctx.app).put(`/api/events/${id}`).set(admin.auth).send({ code: 'taken' });

    expect(res.status).toBe(409);
    expect(res.body.error).toBe("An event with code 'TAKEN' already exists");
  });

  it('rejects invalid fields and empty updates with 400', async () => {
    const { id } = await ctx.insertEvent();
    const invalid = await request(ctx.app).put(`/api/events/${id}`).set(admin.auth).send({ price: -1 });
    const empty = await request(ctx.app).put(`/api/events/${id}`).set(admin.auth).send({});
    expect(invalid.status).toBe(400);
    expect(empty.status).toBe(400);
  });

  it('returns 404 for an unknown event and 403 for non-admins', async () => {
    const { id } = await ctx.insertEvent();
    const missing = await request(ctx.app).put('/api/events/9999').set(admin.auth).send({ name: 'X' });
    const forbidden = await request(ctx.app).put(`/api/events/${id}`).set(customer.auth).send({ name: 'X' });
    expect(missing.status).toBe(404);
    expect(forbidden.status).toBe(403);
  });

  it('returns 404 for a non-numeric id', async () => {
    const res = await request(ctx.app).put('/api/events/abc').set(admin.auth).send({ name: 'X' });
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/events/:id', () => {
  it('lets an admin delete an event', async () => {
    const { id } = await ctx.insertEvent();
    const res = await request(ctx.app).delete(`/api/events/${id}`).set(admin.auth);
    expect(res.status).toBe(204);
    expect(await ctx.seatsOf(id)).toBeUndefined();
  });

  it('returns 404 for an unknown event and 403 for non-admins', async () => {
    const { id } = await ctx.insertEvent();
    const missing = await request(ctx.app).delete('/api/events/9999').set(admin.auth);
    const forbidden = await request(ctx.app).delete(`/api/events/${id}`).set(customer.auth);
    expect(missing.status).toBe(404);
    expect(forbidden.status).toBe(403);
  });
});
