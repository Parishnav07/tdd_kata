import { Link } from 'react-router-dom';

/** Split-screen shell shared by the login and registration pages. */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-4 py-10 md:grid-cols-2">
      <section className="hidden md:block">
        <Link to="/" className="text-2xl font-extrabold tracking-tight">
          🎟️ <span className="bg-gradient-to-r from-violet-300 to-fuchsia-300 bg-clip-text text-transparent">Encore</span>
        </Link>
        <h1 className="mt-8 text-5xl font-extrabold leading-tight tracking-tight">
          Your front-row seat to
          <span className="block bg-gradient-to-r from-violet-400 via-fuchsia-400 to-amber-300 bg-clip-text text-transparent">
            every live moment.
          </span>
        </h1>
        <p className="mt-5 max-w-md text-slate-400">
          Concerts, conferences, sports and theatre — discover what&apos;s on, grab tickets in seconds and manage
          your bookings in one place.
        </p>
        <div className="mt-8 flex gap-3 text-3xl" aria-hidden="true">
          <span>🎸</span><span>🎤</span><span>🏟️</span><span>🎭</span>
        </div>
      </section>

      <section className="card mx-auto w-full max-w-md p-8">
        <h2 className="text-2xl font-bold">{title}</h2>
        <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
        <div className="mt-6">{children}</div>
        <p className="mt-6 text-center text-sm text-slate-400">{footer}</p>
      </section>
    </div>
  );
}
