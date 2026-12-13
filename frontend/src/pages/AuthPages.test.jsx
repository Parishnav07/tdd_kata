import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, SESSION_KEY } from '../test/renderWithProviders';
import LoginPage from './LoginPage';
import RegisterPage from './RegisterPage';
import { authApi } from '../api';
import { ApiError } from '../api/client';

vi.mock('../api', () => ({ authApi: { login: vi.fn(), register: vi.fn() } }));

const session = { token: 'jwt-token', user: { id: 7, name: 'Asha', email: 'asha@example.com', role: 'user' } };

beforeEach(() => vi.clearAllMocks());

describe('LoginPage', () => {
  it('logs in, stores the session and goes to the events page', async () => {
    authApi.login.mockResolvedValue(session);
    renderWithProviders(<LoginPage />, { route: '/login', routes: { '/': 'Events home' } });

    await userEvent.type(screen.getByLabelText(/email/i), 'asha@example.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'secret123');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(authApi.login).toHaveBeenCalledWith({ email: 'asha@example.com', password: 'secret123' });
    expect(await screen.findByText('Events home')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(SESSION_KEY))).toEqual(session);
  });

  it('shows the server error when credentials are wrong', async () => {
    authApi.login.mockRejectedValue(new ApiError('Invalid email or password', 401));
    renderWithProviders(<LoginPage />, { route: '/login' });

    await userEvent.type(screen.getByLabelText(/email/i), 'asha@example.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'nope');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });
});

describe('RegisterPage', () => {
  it('registers a new account and signs the user in', async () => {
    authApi.register.mockResolvedValue(session);
    renderWithProviders(<RegisterPage />, { route: '/register', routes: { '/': 'Events home' } });

    await userEvent.type(screen.getByLabelText(/full name/i), 'Asha');
    await userEvent.type(screen.getByLabelText(/email/i), 'asha@example.com');
    await userEvent.type(screen.getByLabelText(/^password/i), 'secret123');
    await userEvent.type(screen.getByLabelText(/confirm password/i), 'secret123');
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(authApi.register).toHaveBeenCalledWith({ name: 'Asha', email: 'asha@example.com', password: 'secret123' });
    expect(await screen.findByText('Events home')).toBeInTheDocument();
  });

  it('validates the form before calling the API', async () => {
    renderWithProviders(<RegisterPage />, { route: '/register' });

    await userEvent.type(screen.getByLabelText(/full name/i), 'Asha');
    await userEvent.type(screen.getByLabelText(/email/i), 'asha@example.com');
    await userEvent.type(screen.getByLabelText(/^password/i), '123');
    await userEvent.type(screen.getByLabelText(/confirm password/i), '456');
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText(/at least 6 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    expect(authApi.register).not.toHaveBeenCalled();
  });
});
