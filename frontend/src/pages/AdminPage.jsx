import { useEffect, useState } from 'react';
import { eventsApi } from '../api';
import { useToast } from '../context/ToastContext';
import EventCard from '../components/EventCard';
import EventFormDialog from '../components/EventFormDialog';
import AddSeatsDialog from '../components/AddSeatsDialog';
import BookingDialog from '../components/BookingDialog';
import ConfirmDialog from '../components/ConfirmDialog';
import { hasStarted } from '../utils/eventStatus';

/** Search lower bound that includes every event, past ones too. */
const ALL_EVENTS_FROM = new Date('2000-01-01T00:00:00Z').toISOString();

const byDate = (a, b) => new Date(a.startsAt) - new Date(b.startsAt);

function Stat({ label, value }) {
  return (
    <div className="card px-5 py-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-extrabold">{value}</p>
    </div>
  );
}

/** Admin console: create, edit, delete events and add seats. */
export default function AdminPage() {
  const toast = useToast();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // Which dialog is open: { type: 'create' | 'edit' | 'seats' | 'delete' | 'book', event? }
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    eventsApi
      .search({ from: ALL_EVENTS_FROM })
      .then(setEvents)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const close = () => setDialog(null);
  const replace = (updated) => setEvents((list) => list.map((e) => (e.id === updated.id ? updated : e)).sort(byDate));

  const handleCreated = (event) => {
    setEvents((list) => [...list, event].sort(byDate));
    toast.success(`Event created: ${event.name}`);
    close();
  };

  const handleUpdated = (event) => {
    replace(event);
    toast.success(`Event updated: ${event.name}`);
    close();
  };

  const handleSeatsAdded = (event, seats) => {
    replace(event);
    toast.success(`Added ${seats} seats to ${event.name}`);
    close();
  };

  const handleBooked = (booking) => {
    setEvents((list) =>
      list.map((e) => (e.id === booking.eventId ? { ...e, seatsAvailable: e.seatsAvailable - booking.tickets } : e)),
    );
    toast.success(`Booked ${booking.tickets} ticket${booking.tickets === 1 ? '' : 's'}`);
    close();
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await eventsApi.remove(dialog.event.id);
      setEvents((list) => list.filter((e) => e.id !== dialog.event.id));
      toast.success(`Event deleted: ${dialog.event.name}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
      close();
    }
  };

  const upcoming = events.filter((e) => !hasStarted(e));
  const seats = upcoming.reduce((sum, e) => sum + e.seatsAvailable, 0);

  return (
    <div className="space-y-6 pt-4">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-fuchsia-300">Admin console</p>
          <h1 className="text-3xl font-extrabold tracking-tight">Manage events</h1>
        </div>
        <button type="button" className="btn-primary" onClick={() => setDialog({ type: 'create' })}>
          + New event
        </button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="All events" value={events.length} />
        <Stat label="Upcoming" value={upcoming.length} />
        <Stat label="Open seats (upcoming)" value={seats.toLocaleString()} />
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </p>
      )}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="card h-80 animate-pulse" />
          ))}
        </div>
      ) : events.length === 0 && !error ? (
        <div className="card px-6 py-16 text-center">
          <p className="text-lg font-semibold">No events yet</p>
          <p className="text-sm text-slate-400">Create your first event to get started.</p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onBook={(e) => setDialog({ type: 'book', event: e })}
              onEdit={(e) => setDialog({ type: 'edit', event: e })}
              onAddSeats={(e) => setDialog({ type: 'seats', event: e })}
              onDelete={(e) => setDialog({ type: 'delete', event: e })}
            />
          ))}
        </div>
      )}

      {dialog?.type === 'create' && <EventFormDialog onClose={close} onSaved={handleCreated} />}
      {dialog?.type === 'edit' && <EventFormDialog event={dialog.event} onClose={close} onSaved={handleUpdated} />}
      {dialog?.type === 'seats' && <AddSeatsDialog event={dialog.event} onClose={close} onSaved={handleSeatsAdded} />}
      {dialog?.type === 'book' && <BookingDialog event={dialog.event} onClose={close} onBooked={handleBooked} />}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          title="Delete this event?"
          message={`"${dialog.event.name}" and all of its bookings will be permanently removed.`}
          confirmLabel="Yes, delete"
          busy={busy}
          onConfirm={confirmDelete}
          onClose={close}
        />
      )}
    </div>
  );
}
