import { useState } from 'react';
import Modal from './Modal';
import { eventsApi } from '../api';
import { formatCurrency, formatDateTime, formatPrice } from '../utils/format';

/** Returns an error message for a ticket count, or null if it is valid. */
function ticketError(count, seatsAvailable) {
  if (!Number.isInteger(count) || count < 1) return 'Choose a whole number of at least 1';
  if (count > seatsAvailable) return `Only ${seatsAvailable} seats available`;
  return null;
}

/** Lets the user choose how many tickets to book and confirms the booking. */
export default function BookingDialog({ event, onClose, onBooked }) {
  const [value, setValue] = useState('1');
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const count = Number(value);
  const error = value === '' ? 'Choose a whole number of at least 1' : ticketError(count, event.seatsAvailable);
  const total = error ? 0 : count * event.price;

  const step = (delta) => setValue(String(Math.min(event.seatsAvailable, Math.max(1, (count || 0) + delta))));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (error) return;
    setServerError('');
    setSubmitting(true);
    try {
      onBooked(await eventsApi.book(event.id, count));
    } catch (err) {
      setServerError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <Modal title={`Book · ${event.name}`} onClose={onClose}>
      <p className="text-sm text-slate-400">
        {event.venue} · {formatDateTime(event.startsAt)}
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
        {serverError && (
          <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
            {serverError}
          </p>
        )}

        <div>
          <label htmlFor="ticket-count" className="label">
            Number of tickets
          </label>
          <div className="flex items-center gap-3">
            <button type="button" className="btn-ghost h-11 w-11 p-0 text-lg" onClick={() => step(-1)} disabled={count <= 1} aria-label="Decrease tickets">
              −
            </button>
            <input
              id="ticket-count"
              type="number"
              min="1"
              max={event.seatsAvailable}
              step="1"
              inputMode="numeric"
              className="input h-11 w-24 text-center text-lg font-bold"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-invalid={Boolean(error)}
            />
            <button
              type="button"
              className="btn-ghost h-11 w-11 p-0 text-lg"
              onClick={() => step(1)}
              disabled={count >= event.seatsAvailable}
              aria-label="Increase tickets"
            >
              +
            </button>
            <span className="text-xs text-slate-500">{event.seatsAvailable} available</span>
          </div>
          {error && <p className="mt-1.5 text-xs text-rose-300">{error}</p>}
        </div>

        <div className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3">
          <span className="text-sm text-slate-400">
            {formatPrice(event.price)} × {error ? '–' : count}
          </span>
          <span className="text-xl font-extrabold" data-testid="booking-total">
            {formatCurrency(total)}
          </span>
        </div>

        <div className="flex gap-3">
          <button type="button" className="btn-ghost flex-1" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary flex-1" disabled={Boolean(error) || submitting}>
            {submitting ? 'Booking…' : 'Confirm booking'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
