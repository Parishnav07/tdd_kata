import { ConflictError } from '../errors.js';

const UNIQUE_VIOLATION = '23505';

/** Maps API field names to database columns. */
const COLUMNS = {
  code: 'code',
  name: 'name',
  venue: 'venue',
  category: 'category',
  startsAt: 'starts_at',
  price: 'price',
  seatsAvailable: 'seats_available',
};

export const toEvent = (row) =>
  row && {
    id: row.id,
    code: row.code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    startsAt: row.starts_at.toISOString(),
    price: Number(row.price),
    seatsAvailable: row.seats_available,
  };

/** Turns the database's unique-constraint error into a readable domain error. */
function rethrowDuplicateCode(err, code) {
  if (err.code === UNIQUE_VIOLATION && err.constraint === 'events_code_key') {
    throw new ConflictError(`An event with code '${code}' already exists`);
  }
  throw err;
}

/** Data access for the `events` table. */
export function createEventRepository(pool) {
  return {
    async create(event) {
      const fields = Object.keys(event);
      const placeholders = fields.map((_, i) => `$${i + 1}`);
      try {
        const { rows } = await pool.query(
          `INSERT INTO events (${fields.map((f) => COLUMNS[f]).join(', ')})
           VALUES (${placeholders.join(', ')}) RETURNING *`,
          fields.map((f) => event[f]),
        );
        return toEvent(rows[0]);
      } catch (err) {
        return rethrowDuplicateCode(err, event.code);
      }
    },

    async findById(id) {
      const { rows } = await pool.query('SELECT * FROM events WHERE id = $1', [id]);
      return toEvent(rows[0]) ?? null;
    },

    async listUpcoming() {
      const { rows } = await pool.query(
        'SELECT * FROM events WHERE starts_at > NOW() ORDER BY starts_at ASC, id ASC',
      );
      return rows.map(toEvent);
    },

    /** Applies `changes` to the event; returns null when it does not exist. */
    async update(id, changes) {
      const fields = Object.keys(changes);
      const assignments = fields.map((f, i) => `${COLUMNS[f]} = $${i + 2}`);
      try {
        const { rows } = await pool.query(
          `UPDATE events SET ${assignments.join(', ')}, updated_at = NOW()
           WHERE id = $1 RETURNING *`,
          [id, ...fields.map((f) => changes[f])],
        );
        return toEvent(rows[0]) ?? null;
      } catch (err) {
        return rethrowDuplicateCode(err, changes.code);
      }
    },

    /** @returns {boolean} whether an event was deleted */
    async delete(id) {
      const { rowCount } = await pool.query('DELETE FROM events WHERE id = $1', [id]);
      return rowCount > 0;
    },
  };
}
