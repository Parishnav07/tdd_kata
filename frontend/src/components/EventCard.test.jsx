import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EventCard from './EventCard';

const inDays = (d) => new Date(Date.now() + d * 86_400_000).toISOString();
const baseEvent = {
  id: 1,
  code: 'ROCK-1',
  name: 'Rock Night',
  venue: 'Arena One',
  category: 'concert',
  startsAt: inDays(5),
  price: 49.5,
  seatsAvailable: 12,
};

describe('EventCard', () => {
  it('shows the event details', () => {
    render(<EventCard event={baseEvent} onBook={() => {}} />);
    expect(screen.getByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
    expect(screen.getByText('Arena One')).toBeInTheDocument();
    expect(screen.getByText('$49.50')).toBeInTheDocument();
    expect(screen.getByText('12 seats left')).toBeInTheDocument();
    expect(screen.getByText(/concert/i)).toBeInTheDocument();
  });

  it('calls onBook with the event when "Book" is clicked', async () => {
    const onBook = vi.fn();
    render(<EventCard event={baseEvent} onBook={onBook} />);
    await userEvent.click(screen.getByRole('button', { name: /book/i }));
    expect(onBook).toHaveBeenCalledWith(baseEvent);
  });

  it('disables the Book button when the event is sold out', () => {
    render(<EventCard event={{ ...baseEvent, seatsAvailable: 0 }} onBook={() => {}} />);
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();
  });

  it('disables the Book button when the event has already started', () => {
    render(<EventCard event={{ ...baseEvent, startsAt: inDays(-1) }} onBook={() => {}} />);
    expect(screen.getByRole('button', { name: /event started/i })).toBeDisabled();
  });

  it('shows admin actions only when admin handlers are provided', async () => {
    const { rerender } = render(<EventCard event={baseEvent} onBook={() => {}} />);
    expect(screen.queryByRole('button', { name: /edit/i })).not.toBeInTheDocument();

    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const onAddSeats = vi.fn();
    rerender(
      <EventCard event={baseEvent} onBook={() => {}} onEdit={onEdit} onDelete={onDelete} onAddSeats={onAddSeats} />,
    );
    await userEvent.click(screen.getByRole('button', { name: /edit/i }));
    await userEvent.click(screen.getByRole('button', { name: /add seats/i }));
    await userEvent.click(screen.getByRole('button', { name: /delete/i }));
    expect(onEdit).toHaveBeenCalledWith(baseEvent);
    expect(onAddSeats).toHaveBeenCalledWith(baseEvent);
    expect(onDelete).toHaveBeenCalledWith(baseEvent);
  });
});
