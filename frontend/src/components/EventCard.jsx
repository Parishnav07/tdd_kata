import { categoryMeta } from '../utils/categories';
import { bookingBlockReason } from '../utils/eventStatus';
import { dateParts, formatDateTime, formatPrice, seatsLabel } from '../utils/format';

/**
 * A single event tile with a "Book" button. The button is disabled (and
 * explains why) when the event is sold out or has already started.
 * Admin actions are rendered only when their handlers are supplied.
 */
export default function EventCard({ event, onBook, onEdit, onDelete, onAddSeats }) {
  const meta = categoryMeta(event.category);
  const blockReason = bookingBlockReason(event);
  const date = dateParts(event.startsAt);
  const lowStock = event.seatsAvailable > 0 && event.seatsAvailable <= 10;
  const isAdmin = Boolean(onEdit || onDelete || onAddSeats);

  return (
    <article className="card group flex flex-col overflow-hidden transition hover:-translate-y-1 hover:border-white/20">
      <div className={`relative h-28 bg-gradient-to-br ${meta.gradient}`}>
        <span className="absolute right-4 top-3 text-5xl opacity-80 drop-shadow transition group-hover:scale-110" aria-hidden="true">
          {meta.emoji}
        </span>
        <span className="absolute left-4 top-4 rounded-full bg-black/30 px-2.5 py-1 text-xs font-semibold uppercase tracking-wider backdrop-blur">
          {meta.label}
        </span>
        <div className="absolute -bottom-6 left-4 flex h-14 w-14 flex-col items-center justify-center rounded-xl border border-white/10 bg-ink-900 shadow-lg">
          <span className="text-[10px] font-bold text-fuchsia-300">{date.month}</span>
          <span className="text-xl font-extrabold leading-none">{date.day}</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 pt-9">
        <h3 className="text-lg font-bold leading-snug">{event.name}</h3>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-400">
          <span aria-hidden="true">📍</span>
          <span>{event.venue}</span>
        </p>
        <p className="mt-0.5 text-sm text-slate-400">
          <time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time>
        </p>
        <p className="mt-0.5 font-mono text-xs text-slate-500">#{event.code}</p>

        <div className="mt-4 flex items-end justify-between">
          <span className="text-2xl font-extrabold">{formatPrice(event.price)}</span>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
              event.seatsAvailable === 0
                ? 'bg-rose-500/15 text-rose-300'
                : lowStock
                  ? 'bg-amber-500/15 text-amber-300'
                  : 'bg-emerald-500/15 text-emerald-300'
            }`}
          >
            {seatsLabel(event.seatsAvailable)}
          </span>
        </div>

        <button
          type="button"
          className="btn-primary mt-4 w-full"
          disabled={Boolean(blockReason)}
          onClick={() => onBook(event)}
        >
          {blockReason ?? 'Book tickets'}
        </button>

        {isAdmin && (
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/5 pt-3">
            <button type="button" className="btn-ghost px-2 py-1.5 text-xs" onClick={() => onEdit(event)}>
              Edit
            </button>
            <button type="button" className="btn-ghost px-2 py-1.5 text-xs" onClick={() => onAddSeats(event)}>
              Add seats
            </button>
            <button type="button" className="btn-danger px-2 py-1.5 text-xs" onClick={() => onDelete(event)}>
              Delete
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
