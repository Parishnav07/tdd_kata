import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const linkClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-semibold transition ${
    isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'
  }`;

/** Top navigation for signed-in users. */
export default function Navbar() {
  const { user, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    signOut();
    navigate('/login');
  };

  return (
    <header
      className="sticky z-30 border-b border-white/5 bg-ink-950/70 backdrop-blur"
      style={{ top: 'env(safe-area-inset-top, 0px)' }}
    >
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3">
        <Link to="/" className="mr-4 text-xl font-extrabold tracking-tight">
          🎟️ <span className="bg-gradient-to-r from-violet-300 to-fuchsia-300 bg-clip-text text-transparent">Encore</span>
        </Link>
        <NavLink to="/" end className={linkClass}>
          Events
        </NavLink>
        <NavLink to="/bookings" className={linkClass}>
          My bookings
        </NavLink>
        {isAdmin && (
          <NavLink to="/admin" className={linkClass}>
            Admin
          </NavLink>
        )}
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-sm text-slate-400 sm:inline">
            {user.name}
            {isAdmin && <span className="ml-2 rounded-full bg-fuchsia-500/20 px-2 py-0.5 text-xs font-bold text-fuchsia-300">ADMIN</span>}
          </span>
          <button type="button" className="btn-ghost px-3 py-1.5" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </nav>
    </header>
  );
}
