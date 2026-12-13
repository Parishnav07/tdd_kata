import { useState } from 'react';
import Modal from './Modal';
import FormField from './FormField';
import { eventsApi } from '../api';
import { CATEGORIES, CATEGORY_KEYS } from '../utils/categories';

const EMPTY = { code: '', name: '', venue: '', category: 'concert', startsAt: '', price: '', seatsAvailable: '' };

/** ISO timestamp -> value for <input type="datetime-local"> in local time. */
const toLocalInput = (iso) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

const toForm = (event) =>
  event
    ? {
        code: event.code,
        name: event.name,
        venue: event.venue,
        category: event.category,
        startsAt: toLocalInput(event.startsAt),
        price: String(event.price),
        seatsAvailable: String(event.seatsAvailable),
      }
    : EMPTY;

/** Converts one form field's string value into the API's type. */
const PARSERS = {
  code: (v) => v.trim(),
  name: (v) => v.trim(),
  venue: (v) => v.trim(),
  category: (v) => v,
  startsAt: (v) => new Date(v).toISOString(),
  price: Number,
  seatsAvailable: Number,
};

const RULES = {
  code: (v) => (v.trim() ? null : 'Event code is required'),
  name: (v) => (v.trim() ? null : 'Name is required'),
  venue: (v) => (v.trim() ? null : 'Venue is required'),
  category: () => null,
  startsAt: (v) => (v && !Number.isNaN(Date.parse(v)) ? null : 'Date and time is required'),
  price: (v) => (v !== '' && Number(v) >= 0 ? null : 'Enter a price of 0 or more'),
  seatsAvailable: (v) => (v !== '' && Number.isInteger(Number(v)) && Number(v) >= 0 ? null : 'Enter a whole number of 0 or more'),
};

/**
 * Create / edit form for events. In edit mode only the fields that were
 * actually changed are sent, so untouched values are never re-validated.
 */
export default function EventFormDialog({ event, onClose, onSaved }) {
  const isEdit = Boolean(event);
  const initial = toForm(event);
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const fields = Object.keys(EMPTY).filter((f) => !isEdit || form[f] !== initial[f]);
    if (isEdit && fields.length === 0) return onClose();

    const found = {};
    fields.forEach((f) => {
      const message = RULES[f](form[f]);
      if (message) found[f] = message;
    });
    setErrors(found);
    if (Object.keys(found).length) return undefined;

    const payload = Object.fromEntries(fields.map((f) => [f, PARSERS[f](form[f])]));
    setSubmitting(true);
    try {
      const saved = isEdit ? await eventsApi.update(event.id, payload) : await eventsApi.create(payload);
      onSaved(saved);
    } catch (err) {
      setServerError(err.message);
      setErrors(err.details ?? {});
      setSubmitting(false);
    }
    return undefined;
  };

  return (
    <Modal title={isEdit ? `Edit · ${event.name}` : 'New event'} onClose={onClose} size="max-w-2xl">
      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
        {serverError && (
          <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200 sm:col-span-2">
            {serverError}
          </p>
        )}
        <FormField label="Event code" placeholder="e.g. ROCK-2027" value={form.code} onChange={update('code')} error={errors.code} />
        <div>
          <label htmlFor="event-category" className="label">
            Category
          </label>
          <select id="event-category" className="input" value={form.category} onChange={update('category')}>
            {CATEGORY_KEYS.map((key) => (
              <option key={key} value={key}>
                {CATEGORIES[key].emoji} {CATEGORIES[key].label}
              </option>
            ))}
          </select>
        </div>
        <FormField label="Name" className="sm:col-span-2" value={form.name} onChange={update('name')} error={errors.name} />
        <FormField label="Venue" className="sm:col-span-2" value={form.venue} onChange={update('venue')} error={errors.venue} />
        <FormField
          label="Date and time"
          type="datetime-local"
          className="sm:col-span-2"
          value={form.startsAt}
          onChange={update('startsAt')}
          error={errors.startsAt}
        />
        <FormField
          label="Ticket price ($)"
          type="number"
          min="0"
          step="0.01"
          value={form.price}
          onChange={update('price')}
          error={errors.price}
        />
        <FormField
          label="Seats available"
          type="number"
          min="0"
          step="1"
          value={form.seatsAvailable}
          onChange={update('seatsAvailable')}
          error={errors.seatsAvailable}
        />
        <div className="mt-2 flex gap-3 sm:col-span-2">
          <button type="button" className="btn-ghost flex-1" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary flex-1" disabled={submitting}>
            {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create event'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
