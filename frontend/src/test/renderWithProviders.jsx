import { render } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

export const SESSION_KEY = 'encore.session';

/** Stores a logged-in session so components render as that user. */
export function signIn(user = { id: 1, name: 'Asha', email: 'asha@example.com', role: 'user' }) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ token: 'test-token', user }));
  return user;
}

/**
 * Renders `ui` at `route` inside the app's providers. Extra routes can be
 * supplied to assert on navigation (e.g. `{ '/': 'Home page' }`).
 */
export function renderWithProviders(ui, { route = '/', path = route, routes = {} } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path={path} element={ui} />
            {Object.entries(routes).map(([p, text]) => (
              <Route key={p} path={p} element={<p>{text}</p>} />
            ))}
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
}
