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

/** Escapes LIKE wildcards so user text is matched literally. */
const escapeLike = (text) => text.replace(/[\\%_]/g, (ch) => `\\${ch}`);

/** Builds a parameterised WHERE clause from search filters. */
function buildSearchClause({ name, venue, category, from, to, minPrice, maxPrice }) {
  const conditions = [];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    conditions.push(sql.replace('?', `$${params.length}`));
  };

  if (name) add('name ILIKE ?', `%${escapeLike(name)}%`);
  if (venue) add('venue ILIKE ?', `%${escapeLike(venue)}%`);
  if (category) add('category = ?', category);
  if (from) add('starts_at >= ?', from);
  if (to) add('starts_at <= ?', to);
  if (minPrice !== undefined) add('price >= ?', minPrice);
  if (maxPrice !== undefined) add('price <= ?', maxPrice);

  return { where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', params };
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

    /**
     * Finds events matching every supplied filter, soonest first.
     * @param {object} filters name, venue (partial), category, from, to, minPrice, maxPrice
     */
    async search(filters = {}) {
      const { where, params } = buildSearchClause(filters);
      const { rows } = await pool.query(
        `SELECT * FROM events ${where} ORDER BY starts_at ASC, id ASC`,
        params,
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
