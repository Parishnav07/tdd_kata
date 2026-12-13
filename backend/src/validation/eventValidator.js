import { ValidationError } from '../errors.js';
import {
  validate,
  requiredString,
  oneOf,
  isoDate,
  nonNegativeNumber,
  wholeNumber,
} from './rules.js';

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'comedy', 'other'];

const inFuture = (value) =>
  Date.parse(value) > Date.now() ? null : 'Date and time must be in the future';

const eventSchema = {
  code: [requiredString('Event code', { max: 30 })],
  name: [requiredString('Name', { max: 150 })],
  venue: [requiredString('Venue', { max: 150 })],
  category: [oneOf('Category', EVENT_CATEGORIES)],
  startsAt: [isoDate('Date and time'), inFuture],
  price: [nonNegativeNumber('Ticket price')],
  seatsAvailable: [wholeNumber('Seats available', { min: 0 })],
};

const EVENT_FIELDS = Object.keys(eventSchema);

/** Keeps only known event fields and normalises the text ones. */
function normalise(input) {
  const event = {};
  for (const field of EVENT_FIELDS) {
    if (input[field] !== undefined) event[field] = input[field];
  }
  for (const field of ['name', 'venue']) {
    if (typeof event[field] === 'string') event[field] = event[field].trim();
  }
  if (typeof event.code === 'string') event.code = event.code.trim().toUpperCase();
  return event;
}

/** Validates a complete event for creation; returns the normalised event. */
export function parseNewEvent(input = {}) {
  const errors = validate(input, eventSchema);
  if (errors) throw new ValidationError('Invalid event details', errors);
  return normalise(input);
}

const optionalText = (value) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined);
const numberFromQuery = (value) => (value === undefined || value === '' ? undefined : Number(value));

const searchSchema = {
  category: [oneOf('Category', EVENT_CATEGORIES)],
  from: [isoDate('"from" date')],
  to: [isoDate('"to" date')],
  minPrice: [nonNegativeNumber('Minimum price')],
  maxPrice: [nonNegativeNumber('Maximum price')],
};

/**
 * Parses search query-string parameters into typed filters.
 * When no "from" date is supplied, the search is limited to upcoming events.
 */
export function parseSearchFilters(query = {}) {
  const filters = {
    name: optionalText(query.name),
    venue: optionalText(query.venue),
    category: optionalText(query.category),
    from: optionalText(query.from),
    to: optionalText(query.to),
    minPrice: numberFromQuery(query.minPrice),
    maxPrice: numberFromQuery(query.maxPrice),
  };
  const errors = validate(filters, searchSchema, { partial: true });
  if (errors) throw new ValidationError('Invalid search filters', errors);

  filters.from = filters.from ? new Date(filters.from) : new Date();
  if (filters.to) filters.to = new Date(filters.to);
  return filters;
}

/** Validates a partial event for update; at least one field is required. */
export function parseEventChanges(input = {}) {
  const changes = normalise(input);
  if (Object.keys(changes).length === 0) {
    throw new ValidationError(`Provide at least one field to update: ${EVENT_FIELDS.join(', ')}`);
  }
  const errors = validate(changes, eventSchema, { partial: true });
  if (errors) throw new ValidationError('Invalid event details', errors);
  return changes;
}
