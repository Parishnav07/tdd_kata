import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { setupTestContext, daysFromNow } from './helpers/testContext.js';

const ctx = setupTestContext();

let admin;
let customer;

beforeEach(async () => {
  admin = await ctx.createAdmin();
  customer = await ctx.createUser();
});

const book = (eventId, body, auth = customer.auth) =>
  request(ctx.app).post(`/api/events/${eventId}/book`).set(auth).send(body);

const addSeats = (eventId, body, auth = admin.auth) =>
  request(ctx.app).post(`/api/events/${eventId}/add-seats`).set(auth).send(body);

describe('POST /api/events/:id/book', () => {
  it('books tickets, returns the booking and decreases seats available', async () => {
    const event = await ctx.insertEvent({ price: 49.5, seatsAvailable: 10 });

    const res = await book(event.id, { tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      id: expect.any(Number),
      eventId: event.id,
      userId: customer.id,
      tickets: 3,
      totalPrice: 148.5,
      status: 'confirmed',
      cancelledAt: null,
      event: { id: event.id, code: event.code, name: event.name, startsAt: event.startsAt },
    });
    expect(Date.parse(res.body.bookedAt)).toBeGreaterThan(Date.now() - 60_000);
    expect(await ctx.seatsOf(event.id)).toBe(7);
  });

  it('stores the booking with the ticket price at the time of booking', async () => {
    const event = await ctx.insertEvent({ price: 20, seatsAvailable: 10 });
    await book(event.id, { tickets: 2 });
    await ctx.pool.query('UPDATE events SET price = 99 WHERE id = $1', [event.id]);

    const { rows } = await ctx.pool.query('SELECT * FROM bookings');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ user_id: customer.id, event_id: event.id, tickets: 2, status: 'confirmed' });
    expect(Number(rows[0].total_price)).toBe(40);
  });

  it('allows booking exactly the remaining seats', async () => {
    const event = await ctx.insertEvent({ seatsAvailable: 4 });
    const res = await book(event.id, { tickets: 4 });
    expect(res.status).toBe(201);
    expect(await ctx.seatsOf(event.id)).toBe(0);
  });

  it.each([[0], [-2], [1.5], ['2'], [null], [undefined]])(
    'rejects tickets = %o with 400 and leaves seats unchanged',
    async (tickets) => {
      const event = await ctx.insertEvent({ seatsAvailable: 10 });
      const res = await book(event.id, { tickets });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/whole number of at least 1/i);
      expect(await ctx.seatsOf(event.id)).toBe(10);
    },
  );

  it('rejects more tickets than seats available with a clear error', async () => {
    const event = await ctx.insertEvent({ seatsAvailable: 2 });
    const res = await book(event.id, { tickets: 3 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Only 2 seats available for this event');
    expect(await ctx.seatsOf(event.id)).toBe(2);
  });

  it('rejects booking a sold-out event', async () => {
    const event = await ctx.insertEvent({ seatsAvailable: 0 });
    const res = await book(event.id, { tickets: 1 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/sold out/i);
  });

  it('rejects booking an event that has already started', async () => {
    const event = await ctx.insertEvent({ startsAt: daysFromNow(-1), seatsAvailable: 10 });
    const res = await book(event.id, { tickets: 1 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already started/i);
    expect(await ctx.seatsOf(event.id)).toBe(10);
  });

  it('returns 404 for an unknown event and 401 without a token', async () => {
    expect((await book(9999, { tickets: 1 })).status).toBe(404);
    expect((await request(ctx.app).post('/api/events/1/book').send({ tickets: 1 })).status).toBe(401);
  });

  it('never oversells when bookings race for the last seats', async () => {
    const event = await ctx.insertEvent({ seatsAvailable: 5 });
    const other = await ctx.createUser();

    const results = await Promise.all([
      book(event.id, { tickets: 3 }),
      book(event.id, { tickets: 3 }, other.auth),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([201, 400]);
    expect(await ctx.seatsOf(event.id)).toBe(2);
  });
});

describe('POST /api/events/:id/add-seats', () => {
  it('lets an admin add seats to an event', async () => {
    const event = await ctx.insertEvent({ seatsAvailable: 10 });
    const res = await addSeats(event.id, { seats: 50 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: event.id, seatsAvailable: 60 });
    expect(await ctx.seatsOf(event.id)).toBe(60);
  });

  it.each([[0], [-5], [2.5], ['10'], [undefined]])('rejects seats = %o with 400', async (seats) => {
    const event = await ctx.insertEvent({ seatsAvailable: 10 });
    const res = await addSeats(event.id, { seats });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/whole number of at least 1/i);
    expect(await ctx.seatsOf(event.id)).toBe(10);
  });

  it('forbids non-admins and 404s for unknown events', async () => {
    const event = await ctx.insertEvent();
    expect((await addSeats(event.id, { seats: 5 }, customer.auth)).status).toBe(403);
    expect((await addSeats(9999, { seats: 5 })).status).toBe(404);
  });
});
