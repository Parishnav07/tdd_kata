import { useState } from 'react';
import Modal from './Modal';
import FormField from './FormField';
import { eventsApi } from '../api';

/** Admin dialog to release additional seats for an event. */
export default function AddSeatsDialog({ event, onClose, onSaved }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const seats = Number(value);
    if (value === '' || !Number.isInteger(seats) || seats < 1) {
      setError('Enter a whole number of at least 1');
      return;
    }
    setSubmitting(true);
    try {
      onSaved(await eventsApi.addSeats(event.id, seats), seats);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <Modal title={`Add seats · ${event.name}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <p className="text-sm text-slate-400">
          Currently <strong className="text-slate-200">{event.seatsAvailable}</strong> seats available.
        </p>
        <FormField
          label="Seats to add"
          type="number"
          min="1"
          step="1"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          error={error}
        />
        <div className="flex gap-3">
          <button type="button" className="btn-ghost flex-1" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary flex-1" disabled={submitting}>
            {submitting ? 'Adding…' : 'Add seats'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
