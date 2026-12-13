import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql');

/** Applies the (idempotent) schema to the database behind `pool`. */
export async function migrate(pool) {
  const sql = await readFile(schemaPath, 'utf8');
  await pool.query(sql);
}

// Allow `npm run migrate` to run this file directly.
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { config } = await import('../config.js');
  const { createPool } = await import('./pool.js');
  const pool = createPool(config.databaseUrl);
  await migrate(pool);
  await pool.end();
  console.log('Database schema is up to date.');
}
