import pg from 'pg';

/**
 * Creates a PostgreSQL connection pool.
 * The pool is injected into the app (see createApp) rather than imported as a
 * singleton, so tests can point the whole application at a test database.
 */
export function createPool(connectionString) {
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set. Copy backend/.env.example to backend/.env and fill it in.');
  }
  return new pg.Pool({ connectionString });
}
