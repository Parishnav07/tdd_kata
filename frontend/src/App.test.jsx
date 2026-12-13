import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders, AppRoutes } from './App';
import { signIn, SESSION_KEY } from './test/renderWithProviders';
import { eventsApi, bookingsApi } from './api';

vi.mock('./api', () => ({
  authApi: { login: vi.fn(), register: vi.fn() },
  eventsApi: { listUpcoming: vi.fn(), search: vi.fn() },
  bookingsApi: { mine: vi.fn() },
}));

const renderAt = (route) =>
  render(
    <MemoryRouter initialEntries={[route]}>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  eventsApi.listUpcoming.mockResolvedValue([]);
  bookingsApi.mine.mockResolvedValue([]);
});

describe('App routing', () => {
  it('sends visitors who are not logged in to the login page', async () => {
    renderAt('/bookings');
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  });

  it('shows the events dashboard to logged-in users, without admin links for customers', async () => {
    signIn();
    renderAt('/');
    expect(await screen.findByText(/no events found/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /my bookings/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
  });

  it('shows the admin link to admins and blocks customers from the admin page', async () => {
    signIn({ id: 1, name: 'Root', email: 'root@example.com', role: 'admin' });
    renderAt('/');
    expect(await screen.findByRole('link', { name: /admin/i })).toBeInTheDocument();
  });

  it('redirects customers away from the admin page', async () => {
    signIn();
    renderAt('/admin');
    expect(await screen.findByText(/no events found/i)).toBeInTheDocument();
  });

  it('logs out and returns to the login page', async () => {
    signIn();
    renderAt('/');
    await userEvent.click(await screen.findByRole('button', { name: /log out/i }));
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('redirects logged-in users away from the login page', async () => {
    signIn();
    renderAt('/login');
    expect(await screen.findByText(/no events found/i)).toBeInTheDocument();
  });
});
