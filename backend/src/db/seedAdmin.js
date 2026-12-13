/**
 * Creates (or promotes) the administrator account.
 * Admins cannot be created through the public API, so this is the supported
 * way to bootstrap one:  `npm run seed:admin`  (reads ADMIN_* from .env).
 */
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export async function ensureAdmin(pool, { name = 'Admin', email, password }) {
  if (!email || !email.trim()) throw new Error('ADMIN_EMAIL is required to seed an admin');
  if (!password || password.length < 6) throw new Error('ADMIN_PASSWORD must be at least 6 characters');

  const passwordHash = await bcrypt.hash(password, 10);
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'admin')
     ON CONFLICT (email) DO UPDATE SET role = 'admin', password_hash = EXCLUDED.password_hash`,
    [name, email.trim().toLowerCase(), passwordHash],
  );
}

// Allow `npm run seed:admin` to run this file directly.
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { config } = await import('../config.js');
  const { createPool } = await import('./pool.js');
  const { migrate } = await import('./migrate.js');
  const pool = createPool(config.databaseUrl);
  await migrate(pool);
  await ensureAdmin(pool, {
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  await pool.end();
  console.log(`Admin account ready: ${process.env.ADMIN_EMAIL}`);
}
