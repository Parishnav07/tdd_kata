import { useCallback, useEffect, useState } from 'react';
import { eventsApi } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import EventCard from '../components/EventCard';
import BookingDialog from '../components/BookingDialog';
import SearchFilters from '../components/SearchFilters';

/** Turns the filter form's raw values into API query parameters. */
export function toSearchQuery(filters) {
  const query = { ...filters };
  // Date inputs give "YYYY-MM-DD": search from the start of the first day to the end of the last.
  if (filters.from) query.from = new Date(`${filters.from}T00:00:00`).toISOString();
  if (filters.to) query.to = new Date(`${filters.to}T23:59:59.999`).toISOString();
  return query;
}

/** Dashboard: browse, search and book upcoming events. */
export default function EventsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(null); // null = plain "upcoming" listing
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bookingEvent, setBookingEvent] = useState(null);

  const load = useCallback(async (activeFilters) => {
    setLoading(true);
    setError('');
    try {
      setEvents(activeFilters ? await eventsApi.search(toSearchQuery(activeFilters)) : await eventsApi.listUpcoming());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(filters);
  }, [filters, load]);

  const handleBooked = (booking) => {
    toast.success(`Booked ${booking.tickets} ticket${booking.tickets === 1 ? '' : 's'} for ${bookingEvent.name}!`);
    setBookingEvent(null);
    load(filters);
  };

  const resultText = filters
    ? `${events.length} event${events.length === 1 ? '' : 's'} found`
    : `${events.length} upcoming event${events.length === 1 ? '' : 's'}`;

  return (
    <div className="space-y-6">
      <header className="pt-4">
        <p className="text-sm font-semibold text-fuchsia-300">Hi {user?.name?.split(' ')[0] ?? 'there'} 👋</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
          What are you{' '}
          <span className="bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent">into tonight?</span>
        </h1>
      </header>

      <SearchFilters onSearch={setFilters} onReset={() => setFilters(null)} />

      {error && (
        <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </p>
      )}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading events">
          {[1, 2, 3].map((n) => (
            <div key={n} className="card h-80 animate-pulse" />
          ))}
        </div>
      ) : events.length === 0 && !error ? (
        <div className="card flex flex-col items-center gap-2 px-6 py-16 text-center">
          <span className="text-5xl" aria-hidden="true">🔭</span>
          <p className="text-lg font-semibold">No events found</p>
          <p className="text-sm text-slate-400">Try different filters, or check back soon for new events.</p>
        </div>
      ) : (
        <>
          <p className="text-sm text-slate-400">{resultText}</p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onBook={setBookingEvent} />
            ))}
          </div>
        </>
      )}

      {bookingEvent && (
        <BookingDialog event={bookingEvent} onClose={() => setBookingEvent(null)} onBooked={handleBooked} />
      )}
    </div>
  );
}
