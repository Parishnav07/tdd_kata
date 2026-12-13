/**
 * Pure helpers that mirror the backend's booking rules so the UI can
 * disable actions that the API would reject anyway.
 */
export const hasStarted = (event, now = new Date()) => new Date(event.startsAt) <= now;

export const isSoldOut = (event) => event.seatsAvailable <= 0;

/** Why an event can't be booked ('Event started' / 'Sold out'), or null if it can. */
export function bookingBlockReason(event, now = new Date()) {
  if (hasStarted(event, now)) return 'Event started';
  if (isSoldOut(event)) return 'Sold out';
  return null;
}

/** A booking can be cancelled while it is confirmed and its event hasn't started. */
export const canCancel = (booking, now = new Date()) =>
  booking.status === 'confirmed' && !hasStarted(booking.event, now);
