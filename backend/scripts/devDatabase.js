/**
 * Starts a persistent, real PostgreSQL server for local development using
 * `embedded-postgres` – handy when PostgreSQL is not installed locally.
 *
 *   npm run db:dev        (leave it running; Ctrl+C to stop)
 *
 * Then set in backend/.env:
 *   DATABASE_URL=postgres://postgres:postgres@localhost:5433/event_booking
 */
import EmbeddedPostgres from 'embedded-postgres';
import path from 'node:path';
import { existsSync } from 'node:fs';

const PORT = Number(process.env.DEV_DB_PORT) || 5433;
const DB_NAME = 'event_booking';
const databaseDir = path.resolve('.dev-db');
const firstRun = !existsSync(databaseDir);

const server = new EmbeddedPostgres({
  databaseDir,
  user: 'postgres',
  password: 'postgres',
  port: PORT,
  persistent: true,
  onLog: () => {},
});

if (firstRun) await server.initialise();
await server.start();
if (firstRun) await server.createDatabase(DB_NAME);

console.log(`PostgreSQL running: postgres://postgres:postgres@localhost:${PORT}/${DB_NAME}`);
console.log('Press Ctrl+C to stop.');

const stop = async () => {
  await server.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
