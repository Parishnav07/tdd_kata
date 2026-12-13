import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiRequest, ApiError, setAuthToken, onUnauthorized } from './client';

const jsonResponse = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

describe('apiRequest', () => {
  beforeEach(() => {
    global.fetch = vi.fn();
    setAuthToken(null);
    onUnauthorized(null);
  });

  it('sends JSON and the bearer token, and returns the parsed body', async () => {
    fetch.mockResolvedValue(jsonResponse(201, { id: 1 }));
    setAuthToken('abc.def');

    const result = await apiRequest('/api/events', { method: 'POST', body: { name: 'X' } });

    expect(result).toEqual({ id: 1 });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('/api/events');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json', Authorization: 'Bearer abc.def' });
    expect(JSON.parse(init.body)).toEqual({ name: 'X' });
  });

  it('serialises query parameters, skipping empty ones', async () => {
    fetch.mockResolvedValue(jsonResponse(200, []));
    await apiRequest('/api/events/search', { query: { name: 'rock', venue: '', minPrice: 10 } });
    expect(fetch.mock.calls[0][0]).toBe('/api/events/search?name=rock&minPrice=10');
  });

  it('returns null for 204 No Content', async () => {
    fetch.mockResolvedValue({ ok: true, status: 204, json: async () => { throw new Error('no body'); } });
    expect(await apiRequest('/api/events/1', { method: 'DELETE' })).toBeNull();
  });

  it('throws an ApiError carrying the server message, status and details', async () => {
    fetch.mockResolvedValue(jsonResponse(400, { error: 'Invalid event details', details: { price: 'bad' } }));

    const error = await apiRequest('/api/events').catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toBe('Invalid event details');
    expect(error.status).toBe(400);
    expect(error.details).toEqual({ price: 'bad' });
  });

  it('notifies the unauthorized handler on 401 responses', async () => {
    const handler = vi.fn();
    onUnauthorized(handler);
    fetch.mockResolvedValue(jsonResponse(401, { error: 'expired' }));

    await expect(apiRequest('/api/bookings/me')).rejects.toThrow('expired');
    expect(handler).toHaveBeenCalled();
  });

  it('reports network failures with a friendly message', async () => {
    fetch.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(apiRequest('/api/events')).rejects.toThrow(/could not reach the server/i);
  });
});
