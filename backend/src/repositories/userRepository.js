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

export function createUserRepository(pool) {
  return {
    async create({ name, email, passwordHash, role = 'user' }) {
      const { rows } = await pool.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [name, email, passwordHash, role],
      );
      return toUser(rows[0]);
    },

    async findByEmail(email) {
      const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
      return toUser(rows[0]) ?? null;
    },
  };
}
