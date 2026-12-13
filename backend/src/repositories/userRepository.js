import { ConflictError } from '../errors.js';

const UNIQUE_VIOLATION = '23505';

/**
 * Data access for the `users` table. The only place that knows its SQL.
 */
const toUser = (row) =>
  row && {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    passwordHash: row.password_hash,
  };

export function createUserRepository(db) {
  return {
    async create({ name, email, passwordHash, role = 'user' }) {
      try {
        const { rows } = await db.query(
          `INSERT INTO users (name, email, password_hash, role)
           VALUES ($1, $2, $3, $4) RETURNING *`,
          [name, email, passwordHash, role],
        );
        return toUser(rows[0]);
      } catch (err) {
        // A concurrent registration can slip past the service's pre-check.
        if (err.code === UNIQUE_VIOLATION) throw new ConflictError('This email is already registered');
        throw err;
      }
    },

    async findByEmail(email) {
      const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email]);
      return toUser(rows[0]) ?? null;
    },
  };
}
