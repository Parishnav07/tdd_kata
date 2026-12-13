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
