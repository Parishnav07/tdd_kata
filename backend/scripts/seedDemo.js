/**
 * Loads a handful of sample events so the UI has something to show.
 * Idempotent: events whose code already exists are left untouched.
 *
 *   npm run seed:demo
 */
import { config } from '../src/config.js';
import { createPool } from '../src/db/pool.js';
import { migrate } from '../src/db/migrate.js';

const DAY = 86_400_000;
const at = (days, hour) => {
  const d = new Date(Date.now() + days * DAY);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

const EVENTS = [
  ['NEON-NIGHTS', 'Neon Nights: Synthwave Live', 'Skyline Arena, Mumbai', 'concert', at(6, 20), 59, 240],
  ['DEVCON-27', 'DevCon 2027: Future of the Web', 'Expo Centre, Bengaluru', 'conference', at(14, 9), 199, 500],
  ['DERBY-FINAL', 'City Derby Cup Final', 'National Stadium, Delhi', 'sports', at(9, 18), 45, 8],
  ['HAMLET-REIMAGINED', 'Hamlet, Reimagined', 'Royal Opera House, Mumbai', 'theatre', at(21, 19), 75, 120],
  ['LAUGH-RIOT', 'Laugh Riot: Stand-up Special', 'The Comedy Store, Pune', 'comedy', at(4, 21), 25, 0],
  ['JAZZ-MONSOON', 'Monsoon Jazz Sessions', 'Blue Frog, Mumbai', 'concert', at(30, 20), 35, 150],
  ['AI-SUMMIT', 'Applied AI Summit', 'HICC, Hyderabad', 'conference', at(45, 10), 349, 300],
  ['MARATHON-24', 'Sunrise City Marathon', 'Marine Drive, Mumbai', 'sports', at(-3, 6), 15, 1000],
];

const pool = createPool(config.databaseUrl);
await migrate(pool);
for (const [code, name, venue, category, startsAt, price, seats] of EVENTS) {
  await pool.query(
    `INSERT INTO events (code, name, venue, category, starts_at, price, seats_available)
     VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (code) DO NOTHING`,
    [code, name, venue, category, startsAt, price, seats],
  );
}
await pool.end();
console.log(`Seeded ${EVENTS.length} demo events.`);
