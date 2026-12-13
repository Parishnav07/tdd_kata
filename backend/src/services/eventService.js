import { NotFoundError } from '../errors.js';
import { parseNewEvent, parseEventChanges, parseSearchFilters } from '../validation/eventValidator.js';

/** Converts a route parameter into a positive integer id, or 404s. */
export function parseId(raw, resource = 'Event') {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new NotFoundError(`${resource} not found`);
  return id;
}

/** Event catalogue use-cases (admin management + browsing). */
export function createEventService({ events }) {
  const notFound = () => new NotFoundError('Event not found');

  return {
    create: (input) => events.create(parseNewEvent(input)),

    listUpcoming: () => events.search({ from: new Date() }),

    search: (query) => events.search(parseSearchFilters(query)),

    async update(rawId, input) {
      const id = parseId(rawId);
      const updated = await events.update(id, parseEventChanges(input));
      if (!updated) throw notFound();
      return updated;
    },

    async remove(rawId) {
      const deleted = await events.delete(parseId(rawId));
      if (!deleted) throw notFound();
    },
  };
}
