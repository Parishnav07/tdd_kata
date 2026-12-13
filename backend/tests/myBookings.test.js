import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { setupTestContext, daysFromNow } from './helpers/testContext.js';

const ctx = setupTestContext();

let alice;
let bob;

beforeEach(async () => {
  alice = await ctx.createUser({ name: 'Alice' });
  bob = await ctx.createUser({ name: 'Bob' });
});

const book = (eventId, tickets, user) =>
  request(ctx.app).post(`/api/events/${eventId}/book`).set(user.auth).send({ tickets });

const cancel = (bookingId, user) =>
  request(ctx.app).post(`/api/bookings/${bookingId}/cancel`).set(user.auth);

/** Moves an event's start time, e.g. into the past after it was booked. */
const rescheduleTo = (eventId, startsAt) =>
  ctx.pool.query('UPDATE events SET starts_at = $2 WHERE id = $1', [eventId, startsAt]);

describe('GET /api/bookings/me', () => {
  it("lists only the caller's bookings, newest first, with event details", async () => {
    const concert = await ctx.insertEvent({ code: 'C1', name: 'Concert' });
    const match = await ctx.insertEvent({ code: 'M1', name: 'Match' });
    await book(concert.id, 2, alice);
    await book(match.id, 1, alice);
    await book(concert.id, 4, bob);

    const res = await request(ctx.app).get('/api/bookings/me').set(alice.auth);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body.map((b) => b.event.code)).toEqual(['M1', 'C1']);
    expect(res.body.every((b) => b.userId === alice.id)).toBe(true);
  });

  it('returns an empty list when the user has no bookings', async () => {
    const res = await request(ctx.app).get('/api/bookings/me').set(bob.auth);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('requires authentication', async () => {
    expect((await request(ctx.app).get('/api/bookings/me')).status).toBe(401);
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  it('cancels the booking and returns its tickets to the event', async () => {
    const event = await ctx.insertEvent({ seatsAvailable: 10 });
    const { body: booking } = await book(event.id, 3, alice);
    expect(await ctx.seatsOf(event.id)).toBe(7);

    const res = await cancel(booking.id, alice);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: booking.id, status: 'cancelled', tickets: 3 });
    expect(Date.parse(res.body.cancelledAt)).toBeGreaterThan(Date.now() - 60_000);
    expect(await ctx.seatsOf(event.id)).toBe(10);
  });

  it('only lets the user who made the booking cancel it', async () => {
    const event = await ctx.insertEvent({ seatsAvailable: 10 });
    const { body: booking } = await book(event.id, 3, alice);

    const res = await cancel(booking.id, bob);

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/only cancel your own bookings/i);
    expect(await ctx.seatsOf(event.id)).toBe(7);
  });

  it('does not allow an admin to cancel somebody else’s booking either', async () => {
    const admin = await ctx.createAdmin();
    const event = await ctx.insertEvent();
    const { body: booking } = await book(event.id, 1, alice);
    expect((await cancel(booking.id, admin)).status).toBe(403);
  });

  it('rejects cancelling twice and does not return tickets twice', async () => {
    const event = await ctx.insertEvent({ seatsAvailable: 10 });
    const { body: booking } = await book(event.id, 3, alice);
    await cancel(booking.id, alice);

    const res = await cancel(booking.id, alice);

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already cancelled/i);
    expect(await ctx.seatsOf(event.id)).toBe(10);
  });

  it('rejects cancelling once the event has started', async () => {
    const event = await ctx.insertEvent({ seatsAvailable: 10 });
    const { body: booking } = await book(event.id, 2, alice);
    await rescheduleTo(event.id, daysFromNow(-1));

    const res = await cancel(booking.id, alice);

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already started/i);
    expect(await ctx.seatsOf(event.id)).toBe(8);
  });

  it('returns 404 for an unknown booking and 401 without a token', async () => {
    expect((await cancel(9999, alice)).status).toBe(404);
    expect((await cancel('abc', alice)).status).toBe(404);
    expect((await request(ctx.app).post('/api/bookings/1/cancel')).status).toBe(401);
  });

  it('is safe against two simultaneous cancellations', async () => {
    const event = await ctx.insertEvent({ seatsAvailable: 10 });
    const { body: booking } = await book(event.id, 4, alice);

    const results = await Promise.all([cancel(booking.id, alice), cancel(booking.id, alice)]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await ctx.seatsOf(event.id)).toBe(10);
  });
});
