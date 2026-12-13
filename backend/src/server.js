import { config } from './config.js';
import { createPool } from './db/pool.js';
import { migrate } from './db/migrate.js';
import { createApp } from './app.js';

const pool = createPool(config.databaseUrl);
await migrate(pool);

createApp({ pool }).listen(config.port, () => {
  console.log(`Event booking API listening on http://localhost:${config.port}`);
});
