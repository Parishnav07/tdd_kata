/**
 * Starts a throw-away, real PostgreSQL server for the test run using the
 * `embedded-postgres` package (no local install or credentials required).
 *
 * Set TEST_DATABASE_URL to run the suite against an existing database instead.
 */
import EmbeddedPostgres from 'embedded-postgres';
import path from 'node:path';
import { rm } from 'node:fs/promises';

const PORT = 54329;
const DB_NAME = 'event_booking_test';

export default async function setup({ provide }) {
  if (process.env.TEST_DATABASE_URL) {
    provide('databaseUrl', process.env.TEST_DATABASE_URL);
    return undefined;
  }

  const databaseDir = path.resolve('.test-db');
  await rm(databaseDir, { recursive: true, force: true });

  const server = new EmbeddedPostgres({
    databaseDir,
    user: 'postgres',
    password: 'postgres',
    port: PORT,
    persistent: false,
    onLog: () => {},
  });
  await server.initialise();
  await server.start();
  await server.createDatabase(DB_NAME);

  provide('databaseUrl', `postgres://postgres:postgres@localhost:${PORT}/${DB_NAME}`);

  return async () => {
    await server.stop();
  };
}
