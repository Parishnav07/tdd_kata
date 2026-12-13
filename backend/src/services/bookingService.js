import { NotFoundError, ValidationError } from '../errors.js';
import { wholeNumber } from '../validation/rules.js';
import { parseId } from './eventService.js';

const ticketRule = wholeNumber('Number of tickets', { min: 1 });

const seatsLabel = (n) => `${n} seat${n === 1 ? '' : 's'}`;

/**
 * Booking use-cases.
 * @param {object} deps.bookings  booking repository bound to the pool (reads)
 * @param {Function} deps.inTransaction  runs a callback with transaction-bound
 *   repositories `{ events, bookings }`
 */
export function createBookingService({ inTransaction }) {
  return {
    /**
     * Books `input.tickets` seats on an event for a user. The event row is
     * locked for the duration of the transaction so concurrent bookings can
     * never oversell.
     */
    async book(userId, rawEventId, input = {}) {
      const eventId = parseId(rawEventId);
      const tickets = input.tickets;
      const ticketError = ticketRule(tickets);
      if (ticketError) throw new ValidationError(ticketError, { tickets: ticketError });

      return inTransaction(async ({ events, bookings }) => {
        const event = await events.findByIdForUpdate(eventId);
        if (!event) throw new NotFoundError('Event not found');
        if (Date.parse(event.startsAt) <= Date.now()) {
          throw new ValidationError('This event has already started and can no longer be booked');
        }
        if (event.seatsAvailable === 0) throw new ValidationError('This event is sold out');
        if (tickets > event.seatsAvailable) {
          throw new ValidationError(`Only ${seatsLabel(event.seatsAvailable)} available for this event`);
        }

        await events.changeSeats(eventId, -tickets);
        return bookings.create({ userId, eventId, tickets });
      });
    },
  };
}
