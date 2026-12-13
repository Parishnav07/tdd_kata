import { describe, it, expect } from 'vitest';
import { hasStarted, isSoldOut, bookingBlockReason, canCancel } from './eventStatus';

const NOW = new Date('2027-06-01T12:00:00Z');
const event = (overrides = {}) => ({ startsAt: '2027-07-01T18:00:00Z', seatsAvailable: 10, ...overrides });

describe('event status helpers', () => {
  it('knows whether an event has started', () => {
    expect(hasStarted(event(), NOW)).toBe(false);
    expect(hasStarted(event({ startsAt: '2027-06-01T12:00:00Z' }), NOW)).toBe(true);
    expect(hasStarted(event({ startsAt: '2027-05-01T12:00:00Z' }), NOW)).toBe(true);
  });

  it('knows whether an event is sold out', () => {
    expect(isSoldOut(event({ seatsAvailable: 0 }))).toBe(true);
    expect(isSoldOut(event({ seatsAvailable: 1 }))).toBe(false);
  });

  it('explains why an event cannot be booked, or returns null', () => {
    expect(bookingBlockReason(event(), NOW)).toBeNull();
    expect(bookingBlockReason(event({ seatsAvailable: 0 }), NOW)).toBe('Sold out');
    expect(bookingBlockReason(event({ startsAt: '2027-01-01T00:00:00Z' }), NOW)).toBe('Event started');
    expect(bookingBlockReason(event({ startsAt: '2027-01-01T00:00:00Z', seatsAvailable: 0 }), NOW)).toBe(
      'Event started',
    );
  });

  it('allows cancelling only confirmed bookings for events that have not started', () => {
    const booking = (status, startsAt) => ({ status, event: { startsAt } });
    expect(canCancel(booking('confirmed', '2027-07-01T00:00:00Z'), NOW)).toBe(true);
    expect(canCancel(booking('cancelled', '2027-07-01T00:00:00Z'), NOW)).toBe(false);
    expect(canCancel(booking('confirmed', '2027-05-01T00:00:00Z'), NOW)).toBe(false);
  });
});
