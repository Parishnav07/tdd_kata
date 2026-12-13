import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { authenticate } from './middleware/auth.js';
import { createUserRepository } from './repositories/userRepository.js';
import { createEventRepository } from './repositories/eventRepository.js';
import { tokenService } from './services/tokenService.js';
import { createAuthService } from './services/authService.js';
import { createEventService } from './services/eventService.js';
import { createBookingRepository } from './repositories/bookingRepository.js';
import { createBookingService } from './services/bookingService.js';
import { withTransaction } from './db/transaction.js';
import { bookingRoutes } from './routes/bookingRoutes.js';
import { authRoutes } from './routes/authRoutes.js';
import { eventRoutes } from './routes/eventRoutes.js';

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
  const events = createEventRepository(pool);
  const authService = createAuthService({ users, tokens: tokenService });
  const eventService = createEventService({ events });
  const bookingService = createBookingService({
    bookings: createBookingRepository(pool),
    inTransaction: (work) =>
      withTransaction(pool, (client) =>
        work({ events: createEventRepository(client), bookings: createBookingRepository(client) }),
      ),
  });
  const requireAuth = authenticate(tokenService);

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes({ authService }));
  app.use('/api/events', requireAuth, eventRoutes({ eventService }));
  app.use('/api', bookingRoutes({ bookingService, requireAuth }));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
