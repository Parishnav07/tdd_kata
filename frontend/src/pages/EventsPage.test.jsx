import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, signIn } from '../test/renderWithProviders';
import EventsPage from './EventsPage';
import { eventsApi } from '../api';

vi.mock('../api', () => ({
  eventsApi: { listUpcoming: vi.fn(), search: vi.fn(), book: vi.fn() },
}));

const inDays = (d) => new Date(Date.now() + d * 86_400_000).toISOString();
const events = [
  { id: 1, code: 'ROCK', name: 'Rock Night', venue: 'Arena', category: 'concert', startsAt: inDays(3), price: 50, seatsAvailable: 10 },
  { id: 2, code: 'CONF', name: 'JS Conf', venue: 'Expo', category: 'conference', startsAt: inDays(9), price: 200, seatsAvailable: 0 },
];

beforeEach(() => {
  vi.clearAllMocks();
  signIn();
});

describe('EventsPage', () => {
  it('lists upcoming events', async () => {
    eventsApi.listUpcoming.mockResolvedValue(events);
    renderWithProviders(<EventsPage />);

    expect(await screen.findByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'JS Conf' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();
  });

  it('searches with the chosen filters', async () => {
    eventsApi.listUpcoming.mockResolvedValue(events);
    eventsApi.search.mockResolvedValue([events[0]]);
    renderWithProviders(<EventsPage />);
    await screen.findByRole('heading', { name: 'Rock Night' });

    await userEvent.type(screen.getByLabelText(/event name/i), 'rock');
    await userEvent.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await userEvent.type(screen.getByLabelText(/max price/i), '100');
    await userEvent.click(screen.getByRole('button', { name: /search/i }));

    expect(eventsApi.search).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'rock', category: 'concert', maxPrice: '100' }),
    );
    expect(await screen.findByText(/1 event found/i)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'JS Conf' })).not.toBeInTheDocument();
  });

  it('shows an empty state when nothing matches', async () => {
    eventsApi.listUpcoming.mockResolvedValue([]);
    renderWithProviders(<EventsPage />);
    expect(await screen.findByText(/no events found/i)).toBeInTheDocument();
  });

  it('opens the booking dialog and refreshes seats after booking', async () => {
    eventsApi.listUpcoming
      .mockResolvedValueOnce(events)
      .mockResolvedValueOnce([{ ...events[0], seatsAvailable: 9 }, events[1]]);
    eventsApi.book.mockResolvedValue({ id: 5, tickets: 1, totalPrice: 50 });
    renderWithProviders(<EventsPage />);

    const card = (await screen.findByRole('heading', { name: 'Rock Night' })).closest('article');
    await userEvent.click(within(card).getByRole('button', { name: /^book/i }));
    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(eventsApi.book).toHaveBeenCalledWith(1, 1);
    expect(await screen.findByText('9 seats left')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/booked 1 ticket/i);
  });

  it('shows a load error', async () => {
    eventsApi.listUpcoming.mockRejectedValue(new Error('Could not reach the server'));
    renderWithProviders(<EventsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server');
  });
});
