import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Navbar from './Navbar';

/** Renders nested routes inside the app shell, only for signed-in users. */
export function ProtectedLayout() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 pb-16">
        <Outlet />
      </main>
    </>
  );
}

/** Nested routes that only admins may see; others are sent home. */
export function AdminOnly() {
  const { isAdmin } = useAuth();
  return isAdmin ? <Outlet /> : <Navigate to="/" replace />;
}

/** Login/register: signed-in users are sent to the dashboard. */
export function PublicOnly() {
  const { user } = useAuth();
  return user ? <Navigate to="/" replace /> : <Outlet />;
}
