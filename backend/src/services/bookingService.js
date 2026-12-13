import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../errors.js';
import { wholeNumber } from '../validation/rules.js';
import { parseId } from './eventService.js';

const ticketRule = wholeNumber('Number of tickets', { min: 1 });

const seatsLabel = (n) => `${n} seat${n === 1 ? '' : 's'}`;

const hasStarted = (event) => Date.parse(event.startsAt) <= Date.now();

/**
 * Booking use-cases.
 * @param {object} deps.bookings  booking repository bound to the pool (reads)
 * @param {Function} deps.inTransaction  runs a callback with transaction-bound
 *   repositories `{ events, bookings }`
 */
export function createBookingService({ bookings, inTransaction }) {
  return {
    /**
     * Books `input.tickets` seats on an event for a user. The event row is
     * locked for the duration of the transaction so concurrent bookings can
     * never oversell.
     */
    async book(userId, rawEventId, input = {}) {
      const eventId = parseId(rawEventId);
      const { tickets } = input;
      const ticketError = ticketRule(tickets);
      if (ticketError) throw new ValidationError(ticketError, { tickets: ticketError });

      return inTransaction(async (tx) => {
        const event = await tx.events.findByIdForUpdate(eventId);
        if (!event) throw new NotFoundError('Event not found');
        if (hasStarted(event)) {
          throw new ValidationError('This event has already started and can no longer be booked');
        }
        if (event.seatsAvailable === 0) throw new ValidationError('This event is sold out');
        if (tickets > event.seatsAvailable) {
          throw new ValidationError(`Only ${seatsLabel(event.seatsAvailable)} available for this event`);
        }

        await tx.events.changeSeats(eventId, -tickets);
        return tx.bookings.create({ userId, eventId, tickets });
      });
    },

    listForUser: (userId) => bookings.listByUser(userId),

    /**
     * Cancels a booking on behalf of its owner and returns the tickets to the
     * event. The booking row is locked so it can never be cancelled twice.
     */
    async cancel(userId, rawBookingId) {
      const bookingId = parseId(rawBookingId, 'Booking');

      return inTransaction(async (tx) => {
        const booking = await tx.bookings.findByIdForUpdate(bookingId);
        if (!booking) throw new NotFoundError('Booking not found');
        if (booking.userId !== userId) throw new ForbiddenError('You can only cancel your own bookings');
        if (booking.status === 'cancelled') throw new ConflictError('This booking is already cancelled');
        if (hasStarted(booking.event)) {
          throw new ValidationError('This event has already started, so the booking can no longer be cancelled');
        }

        await tx.events.changeSeats(booking.eventId, booking.tickets);
        return tx.bookings.markCancelled(bookingId);
      });
    },
  };
}
