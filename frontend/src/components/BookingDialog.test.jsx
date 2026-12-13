import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BookingDialog from './BookingDialog';
import { eventsApi } from '../api';
import { ApiError } from '../api/client';

vi.mock('../api', () => ({ eventsApi: { book: vi.fn() } }));

const event = {
  id: 3,
  name: 'Jazz Evening',
  venue: 'Blue Hall',
  startsAt: new Date(Date.now() + 86_400_000).toISOString(),
  price: 20,
  seatsAvailable: 4,
};

const renderDialog = (props = {}) =>
  render(<BookingDialog event={event} onClose={vi.fn()} onBooked={vi.fn()} {...props} />);

const ticketInput = () => screen.getByLabelText(/number of tickets/i);

beforeEach(() => vi.clearAllMocks());

describe('BookingDialog', () => {
  it('starts at one ticket and shows the running total', async () => {
    renderDialog();
    expect(ticketInput()).toHaveValue(1);
    expect(screen.getByTestId('booking-total')).toHaveTextContent('$20.00');

    await userEvent.click(screen.getByRole('button', { name: /increase/i }));
    expect(ticketInput()).toHaveValue(2);
    expect(screen.getByTestId('booking-total')).toHaveTextContent('$40.00');
  });

  it('does not go below 1 or above the seats available', async () => {
    renderDialog();
    expect(screen.getByRole('button', { name: /decrease/i })).toBeDisabled();
    await userEvent.clear(ticketInput());
    await userEvent.type(ticketInput(), '4');
    expect(screen.getByRole('button', { name: /increase/i })).toBeDisabled();
  });

  it('blocks confirmation for an invalid ticket count', async () => {
    renderDialog();
    await userEvent.clear(ticketInput());
    await userEvent.type(ticketInput(), '9');
    expect(screen.getByText(/only 4 seats available/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /confirm booking/i })).toBeDisabled();
  });

  it('books the tickets and reports the booking', async () => {
    const booking = { id: 11, tickets: 2, totalPrice: 40 };
    eventsApi.book.mockResolvedValue(booking);
    const onBooked = vi.fn();
    renderDialog({ onBooked });

    await userEvent.click(screen.getByRole('button', { name: /increase/i }));
    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(eventsApi.book).toHaveBeenCalledWith(3, 2);
    expect(onBooked).toHaveBeenCalledWith(booking);
  });

  it('shows the server error if the booking fails', async () => {
    eventsApi.book.mockRejectedValue(new ApiError('Only 1 seat available for this event', 400));
    const onBooked = vi.fn();
    renderDialog({ onBooked });

    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Only 1 seat available for this event');
    expect(onBooked).not.toHaveBeenCalled();
  });
});
