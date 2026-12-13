import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookingsApi } from '../api';
import { useToast } from '../context/ToastContext';
import ConfirmDialog from '../components/ConfirmDialog';
import { canCancel, hasStarted } from '../utils/eventStatus';
import { categoryMeta } from '../utils/categories';
import { formatCurrency, formatDateTime } from '../utils/format';

const STATUS_STYLES = {
  confirmed: 'bg-emerald-500/15 text-emerald-300',
  cancelled: 'bg-slate-500/20 text-slate-400',
};

function BookingRow({ booking, onCancel }) {
  const { event } = booking;
  const meta = categoryMeta(event.category);
  const cancellable = canCancel(booking);
  const isCancelled = booking.status === 'cancelled';

  return (
    <li className={`card flex flex-col gap-4 p-4 sm:flex-row sm:items-center ${isCancelled ? 'opacity-60' : ''}`}>
      <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-3xl ${meta.gradient}`} aria-hidden="true">
        {meta.emoji}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate text-lg font-bold">{event.name}</h3>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLES[booking.status]}`}>
            {booking.status}
          </span>
        </div>
        <p className="mt-0.5 text-sm text-slate-400">
          📍 {event.venue} · <time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time>
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          Booking #{booking.id} · made {formatDateTime(booking.bookedAt)}
        </p>
      </div>

      <div className="flex items-center justify-between gap-6 sm:justify-end">
        <div className="text-right">
          <p className="text-sm text-slate-400">
            {booking.tickets} ticket{booking.tickets === 1 ? '' : 's'}
          </p>
          <p className="text-xl font-extrabold">{formatCurrency(booking.totalPrice)}</p>
        </div>
        {cancellable && (
          <button type="button" className="btn-danger" onClick={() => onCancel(booking)}>
            Cancel booking
          </button>
        )}
        {!isCancelled && !cancellable && hasStarted(event) && (
          <span className="text-xs font-medium text-slate-500">Event started</span>
        )}
      </div>
    </li>
  );
}

/** The logged-in user's bookings, with cancellation. */
export default function MyBookingsPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null); // booking awaiting cancel confirmation
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    bookingsApi
      .mine()
      .then(setBookings)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const confirmCancel = async () => {
    setBusy(true);
    try {
      const updated = await bookingsApi.cancel(pending.id);
      setBookings((list) => list.map((b) => (b.id === updated.id ? updated : b)));
      toast.success(`Booking cancelled — ${updated.tickets} ticket${updated.tickets === 1 ? '' : 's'} released.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
      setPending(null);
    }
  };

  const upcoming = bookings.filter((b) => b.status === 'confirmed' && !hasStarted(b.event)).length;

  return (
    <div className="space-y-6 pt-4">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight">My bookings</h1>
        {!loading && bookings.length > 0 && (
          <p className="mt-1 text-sm text-slate-400">
            {upcoming} upcoming · {bookings.length} total
          </p>
        )}
      </header>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </p>
      )}

      {loading ? (
        <div className="space-y-3" aria-label="Loading bookings">
          {[1, 2].map((n) => (
            <div key={n} className="card h-24 animate-pulse" />
          ))}
        </div>
      ) : bookings.length === 0 && !error ? (
        <div className="card flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="text-5xl" aria-hidden="true">🎫</span>
          <p className="text-lg font-semibold">No bookings yet</p>
          <p className="text-sm text-slate-400">When you book tickets they will show up here.</p>
          <Link to="/" className="btn-primary mt-2">
            Browse events
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {bookings.map((b) => (
            <BookingRow key={b.id} booking={b} onCancel={setPending} />
          ))}
        </ul>
      )}

      {pending && (
        <ConfirmDialog
          title="Cancel this booking?"
          message={`Your ${pending.tickets} ticket${pending.tickets === 1 ? '' : 's'} for ${pending.event.name} will be released. This cannot be undone.`}
          confirmLabel="Yes, cancel"
          cancelLabel="Keep booking"
          busy={busy}
          onConfirm={confirmCancel}
          onClose={() => setPending(null)}
        />
      )}
    </div>
  );
}
