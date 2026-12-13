/**
 * Data access for the `bookings` table.
 * `db` may be the pool or a transaction client, so the same repository
 * works inside and outside transactions.
 */
const SELECT_WITH_EVENT = `
  SELECT b.*, e.code, e.name, e.venue, e.category, e.starts_at, e.price
  FROM bookings b
  JOIN events e ON e.id = b.event_id`;

const toBooking = (row) =>
  row && {
    id: row.id,
    eventId: row.event_id,
    userId: row.user_id,
    tickets: row.tickets,
    totalPrice: Number(row.total_price),
    status: row.status,
    bookedAt: row.booked_at.toISOString(),
    cancelledAt: row.cancelled_at ? row.cancelled_at.toISOString() : null,
    event: {
      id: row.event_id,
      code: row.code,
      name: row.name,
      venue: row.venue,
      category: row.category,
      startsAt: row.starts_at.toISOString(),
      price: Number(row.price),
    },
  };

export function createBookingRepository(db) {
  const findById = async (id) => {
    const { rows } = await db.query(`${SELECT_WITH_EVENT} WHERE b.id = $1`, [id]);
    return toBooking(rows[0]) ?? null;
  };

  return {
    findById,

    /**
     * Records a confirmed booking. The total is computed in SQL from the
     * event's current ticket price, so it reflects the price at booking time.
     */
    async create({ userId, eventId, tickets }) {
      const { rows } = await db.query(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price)
         SELECT $1, id, $3::int, price * $3::int FROM events WHERE id = $2
         RETURNING id`,
        [userId, eventId, tickets],
      );
      return findById(rows[0].id);
    },

    /** Reads a booking and locks its row until the surrounding transaction ends. */
    async findByIdForUpdate(id) {
      const { rows } = await db.query(`${SELECT_WITH_EVENT} WHERE b.id = $1 FOR UPDATE OF b`, [id]);
      return toBooking(rows[0]) ?? null;
    },

    /** All bookings of one user, newest first. */
    async listByUser(userId) {
      const { rows } = await db.query(
        `${SELECT_WITH_EVENT} WHERE b.user_id = $1 ORDER BY b.booked_at DESC, b.id DESC`,
        [userId],
      );
      return rows.map(toBooking);
    },

    async markCancelled(id) {
      await db.query(
        "UPDATE bookings SET status = 'cancelled', cancelled_at = NOW() WHERE id = $1",
        [id],
      );
      return findById(id);
    },
  };
}
