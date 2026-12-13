import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createUserRepository } from './repositories/userRepository.js';
import { tokenService } from './services/tokenService.js';
import { createAuthService } from './services/authService.js';
import { authRoutes } from './routes/authRoutes.js';

/**
 * Builds the Express application.
 * Dependencies (the database pool) are injected so the same wiring is used
 * in production and in tests – only the pool differs.
 */
export function createApp({ pool }) {
  const app = express();
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());

  // Composition root: wire repositories -> services -> routes.
  const users = createUserRepository(pool);
  const authService = createAuthService({ users, tokens: tokenService });

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes({ authService }));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
