import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, signIn } from '../test/renderWithProviders';
import MyBookingsPage from './MyBookingsPage';
import { bookingsApi } from '../api';
import { ApiError } from '../api/client';

vi.mock('../api', () => ({ bookingsApi: { mine: vi.fn(), cancel: vi.fn() } }));

const inDays = (d) => new Date(Date.now() + d * 86_400_000).toISOString();
const booking = (id, overrides = {}, eventOverrides = {}) => ({
  id,
  tickets: 2,
  totalPrice: 100,
  status: 'confirmed',
  bookedAt: inDays(-1),
  cancelledAt: null,
  event: { id: id * 10, code: `E${id}`, name: `Event ${id}`, venue: 'Hall', category: 'concert', startsAt: inDays(5), price: 50, ...eventOverrides },
  ...overrides,
});

const rowFor = (name) => screen.getByRole('heading', { name }).closest('li');

beforeEach(() => {
  vi.clearAllMocks();
  signIn();
});

describe('MyBookingsPage', () => {
  it("lists the user's bookings with tickets, total and status", async () => {
    bookingsApi.mine.mockResolvedValue([booking(1), booking(2, { status: 'cancelled', cancelledAt: inDays(0) })]);
    renderWithProviders(<MyBookingsPage />);

    const first = (await screen.findByRole('heading', { name: 'Event 1' })).closest('li');
    expect(within(first).getByText(/2 tickets/i)).toBeInTheDocument();
    expect(within(first).getByText('$100.00')).toBeInTheDocument();
    expect(within(first).getByText(/confirmed/i)).toBeInTheDocument();
    expect(within(rowFor('Event 2')).getByText(/cancelled/i)).toBeInTheDocument();
  });

  it('offers Cancel only on bookings that can still be cancelled', async () => {
    bookingsApi.mine.mockResolvedValue([
      booking(1),
      booking(2, { status: 'cancelled' }),
      booking(3, {}, { startsAt: inDays(-2) }),
    ]);
    renderWithProviders(<MyBookingsPage />);
    await screen.findByRole('heading', { name: 'Event 1' });

    expect(within(rowFor('Event 1')).getByRole('button', { name: /cancel/i })).toBeEnabled();
    expect(within(rowFor('Event 2')).queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
    expect(within(rowFor('Event 3')).queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
    expect(within(rowFor('Event 3')).getByText(/event started/i)).toBeInTheDocument();
  });

  it('cancels a booking after confirmation and updates its status', async () => {
    bookingsApi.mine.mockResolvedValue([booking(1)]);
    bookingsApi.cancel.mockResolvedValue(booking(1, { status: 'cancelled', cancelledAt: inDays(0) }));
    renderWithProviders(<MyBookingsPage />);

    await userEvent.click(await screen.findByRole('button', { name: /cancel booking/i }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /yes, cancel/i }));

    expect(bookingsApi.cancel).toHaveBeenCalledWith(1);
    expect(await within(rowFor('Event 1')).findByText(/cancelled/i)).toBeInTheDocument();
    expect(within(rowFor('Event 1')).queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/booking cancelled/i);
  });

  it('shows an error toast if cancelling fails', async () => {
    bookingsApi.mine.mockResolvedValue([booking(1)]);
    bookingsApi.cancel.mockRejectedValue(new ApiError('This booking is already cancelled', 409));
    renderWithProviders(<MyBookingsPage />);

    await userEvent.click(await screen.findByRole('button', { name: /cancel booking/i }));
    await userEvent.click(screen.getByRole('button', { name: /yes, cancel/i }));

    expect(await screen.findByRole('status')).toHaveTextContent('This booking is already cancelled');
  });

  it('shows an empty state with a link to browse events', async () => {
    bookingsApi.mine.mockResolvedValue([]);
    renderWithProviders(<MyBookingsPage />);
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse events/i })).toHaveAttribute('href', '/');
  });
});
