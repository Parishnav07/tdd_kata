/**
 * Centralised runtime configuration, read once from environment variables.
 * Keeping every env lookup here means the rest of the code never touches
 * process.env directly, which makes it easier to test and reason about.
 */
import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT) || 4000,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  corsOrigin: process.env.CORS_ORIGIN || '*',
};
