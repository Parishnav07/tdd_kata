import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, signIn } from '../test/renderWithProviders';
import AdminPage from './AdminPage';
import { eventsApi } from '../api';
import { ApiError } from '../api/client';

vi.mock('../api', () => ({
  eventsApi: { search: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), addSeats: vi.fn(), book: vi.fn() },
}));

const inDays = (d) => new Date(Date.now() + d * 86_400_000).toISOString();
const rock = { id: 1, code: 'ROCK', name: 'Rock Night', venue: 'Arena', category: 'concert', startsAt: inDays(3), price: 50, seatsAvailable: 10 };

const cardFor = (name) => screen.getByRole('heading', { name }).closest('article');
const dialog = () => screen.getByRole('dialog');
const field = (label) => within(dialog()).getByLabelText(label);

beforeEach(() => {
  vi.clearAllMocks();
  signIn({ id: 1, name: 'Root', email: 'root@example.com', role: 'admin' });
  eventsApi.search.mockResolvedValue([rock]);
});

describe('AdminPage', () => {
  it('loads every event, including past ones', async () => {
    renderWithProviders(<AdminPage />);
    expect(await screen.findByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
    const [query] = eventsApi.search.mock.calls[0];
    expect(new Date(query.from).getFullYear()).toBeLessThan(2001);
  });

  it('creates an event from the form', async () => {
    const created = { ...rock, id: 2, code: 'JAZZ-1', name: 'Jazz Evening', category: 'theatre', price: 25.5, seatsAvailable: 80 };
    eventsApi.create.mockResolvedValue(created);
    renderWithProviders(<AdminPage />);
    await screen.findByRole('heading', { name: 'Rock Night' });

    await userEvent.click(screen.getByRole('button', { name: /new event/i }));
    await userEvent.type(field(/event code/i), 'JAZZ-1');
    await userEvent.type(field(/^name/i), 'Jazz Evening');
    await userEvent.type(field(/venue/i), 'Blue Hall');
    await userEvent.selectOptions(field(/category/i), 'theatre');
    fireEvent.change(field(/date and time/i), { target: { value: '2030-05-01T19:30' } });
    await userEvent.type(field(/ticket price/i), '25.5');
    await userEvent.type(field(/seats/i), '80');
    await userEvent.click(within(dialog()).getByRole('button', { name: /create event/i }));

    expect(eventsApi.create).toHaveBeenCalledWith({
      code: 'JAZZ-1',
      name: 'Jazz Evening',
      venue: 'Blue Hall',
      category: 'theatre',
      startsAt: new Date('2030-05-01T19:30').toISOString(),
      price: 25.5,
      seatsAvailable: 80,
    });
    expect(await screen.findByRole('heading', { name: 'Jazz Evening' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/event created/i);
  });

  it('shows the duplicate-code error from the API and keeps the form open', async () => {
    eventsApi.create.mockRejectedValue(new ApiError("An event with code 'ROCK' already exists", 409));
    renderWithProviders(<AdminPage />);
    await screen.findByRole('heading', { name: 'Rock Night' });

    await userEvent.click(screen.getByRole('button', { name: /new event/i }));
    await userEvent.type(field(/event code/i), 'rock');
    await userEvent.type(field(/^name/i), 'Copy');
    await userEvent.type(field(/venue/i), 'Arena');
    fireEvent.change(field(/date and time/i), { target: { value: '2030-05-01T19:30' } });
    await userEvent.type(field(/ticket price/i), '10');
    await userEvent.type(field(/seats/i), '5');
    await userEvent.click(within(dialog()).getByRole('button', { name: /create event/i }));

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent("An event with code 'ROCK' already exists");
  });

  it('validates required fields before calling the API', async () => {
    renderWithProviders(<AdminPage />);
    await screen.findByRole('heading', { name: 'Rock Night' });
    await userEvent.click(screen.getByRole('button', { name: /new event/i }));
    await userEvent.click(within(dialog()).getByRole('button', { name: /create event/i }));

    expect(within(dialog()).getByText(/event code is required/i)).toBeInTheDocument();
    expect(eventsApi.create).not.toHaveBeenCalled();
  });

  it('edits an event, sending only the changed fields', async () => {
    eventsApi.update.mockResolvedValue({ ...rock, name: 'Rock Night Deluxe' });
    renderWithProviders(<AdminPage />);

    await screen.findByRole('heading', { name: 'Rock Night' });

    await userEvent.click(within(cardFor('Rock Night')).getByRole('button', { name: /edit/i }));
    expect(field(/^name/i)).toHaveValue('Rock Night');
    await userEvent.clear(field(/^name/i));
    await userEvent.type(field(/^name/i), 'Rock Night Deluxe');
    await userEvent.click(within(dialog()).getByRole('button', { name: /save changes/i }));

    expect(eventsApi.update).toHaveBeenCalledWith(1, { name: 'Rock Night Deluxe' });
    expect(await screen.findByRole('heading', { name: 'Rock Night Deluxe' })).toBeInTheDocument();
  });

  it('adds seats to an event', async () => {
    eventsApi.addSeats.mockResolvedValue({ ...rock, seatsAvailable: 60 });
    renderWithProviders(<AdminPage />);
    await screen.findByRole('heading', { name: 'Rock Night' });

    await userEvent.click(within(cardFor('Rock Night')).getByRole('button', { name: /add seats/i }));
    await userEvent.type(field(/seats to add/i), '50');
    await userEvent.click(within(dialog()).getByRole('button', { name: /add seats/i }));

    expect(eventsApi.addSeats).toHaveBeenCalledWith(1, 50);
    expect(await screen.findByText('60 seats left')).toBeInTheDocument();
  });

  it('deletes an event after confirmation', async () => {
    eventsApi.remove.mockResolvedValue(null);
    renderWithProviders(<AdminPage />);
    await screen.findByRole('heading', { name: 'Rock Night' });

    await userEvent.click(within(cardFor('Rock Night')).getByRole('button', { name: /delete/i }));
    await userEvent.click(within(dialog()).getByRole('button', { name: /yes, delete/i }));

    expect(eventsApi.remove).toHaveBeenCalledWith(1);
    expect(screen.queryByRole('heading', { name: 'Rock Night' })).not.toBeInTheDocument();
  });
});
