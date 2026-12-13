import { Router } from 'express';

/**
 * HTTP adapter for booking endpoints, mounted under /api.
 * Authentication is applied per route (not to the whole /api prefix) so that
 * unknown routes still fall through to the 404 handler.
 */
export function bookingRoutes({ bookingService, requireAuth }) {
  const router = Router();

  router.post('/events/:id/book', requireAuth, async (req, res) => {
    res.status(201).json(await bookingService.book(req.user.id, req.params.id, req.body));
  });

  router.get('/bookings/me', requireAuth, async (req, res) => {
    res.json(await bookingService.listForUser(req.user.id));
  });

  router.post('/bookings/:id/cancel', requireAuth, async (req, res) => {
    res.json(await bookingService.cancel(req.user.id, req.params.id));
  });

  return router;
}
