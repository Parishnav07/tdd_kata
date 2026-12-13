import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { setupTestContext, daysFromNow } from './helpers/testContext.js';

const ctx = setupTestContext();

let customer;

beforeEach(async () => {
  customer = await ctx.createUser();
  await ctx.insertEvent({
    code: 'ROCK', name: 'Rock Night', venue: 'Arena One', category: 'concert', startsAt: daysFromNow(5), price: 50,
  });
  await ctx.insertEvent({
    code: 'JS-CONF', name: 'JS Conference', venue: 'Expo Centre', category: 'conference', startsAt: daysFromNow(10), price: 200,
  });
  await ctx.insertEvent({
    code: 'FINAL', name: 'Cup Final', venue: 'National Stadium', category: 'sports', startsAt: daysFromNow(20), price: 80,
  });
  await ctx.insertEvent({
    code: 'OLD-ROCK', name: 'Rock Classics', venue: 'Arena One', category: 'concert', startsAt: daysFromNow(-3), price: 40,
  });
});

const search = (query) => request(ctx.app).get('/api/events/search').query(query).set(customer.auth);
const codes = (res) => res.body.map((e) => e.code);

describe('GET /api/events/search', () => {
  it('requires authentication', async () => {
    const res = await request(ctx.app).get('/api/events/search');
    expect(res.status).toBe(401);
  });

  it('returns all upcoming events, soonest first, when no filter is given', async () => {
    const res = await search({});
    expect(res.status).toBe(200);
    expect(codes(res)).toEqual(['ROCK', 'JS-CONF', 'FINAL']);
  });

  it('matches part of the name, case-insensitively', async () => {
    expect(codes(await search({ name: 'rOcK' }))).toEqual(['ROCK']);
  });

  it('matches part of the venue', async () => {
    expect(codes(await search({ venue: 'stadium' }))).toEqual(['FINAL']);
  });

  it('filters by exact category', async () => {
    expect(codes(await search({ category: 'conference' }))).toEqual(['JS-CONF']);
  });

  it('filters by a date range (past events only when "from" reaches back)', async () => {
    expect(codes(await search({ from: daysFromNow(7), to: daysFromNow(15) }))).toEqual(['JS-CONF']);
    expect(codes(await search({ from: daysFromNow(-5), to: daysFromNow(6) }))).toEqual(['OLD-ROCK', 'ROCK']);
  });

  it('filters by a price range (inclusive)', async () => {
    expect(codes(await search({ minPrice: 50, maxPrice: 80 }))).toEqual(['ROCK', 'FINAL']);
    expect(codes(await search({ minPrice: 100 }))).toEqual(['JS-CONF']);
  });

  it('combines filters', async () => {
    expect(codes(await search({ venue: 'arena', category: 'concert', maxPrice: 60 }))).toEqual(['ROCK']);
  });

  it('treats % and _ in text filters literally', async () => {
    expect(codes(await search({ name: '%' }))).toEqual([]);
  });

  it.each([
    [{ from: 'yesterday' }, 'from'],
    [{ to: 'soon' }, 'to'],
    [{ minPrice: 'cheap' }, 'minPrice'],
    [{ maxPrice: '-1' }, 'maxPrice'],
    [{ category: 'picnic' }, 'category'],
  ])('rejects invalid filter %o with 400', async (query, field) => {
    const res = await search(query);
    expect(res.status).toBe(400);
    expect(res.body.details).toHaveProperty(field);
  });
});
