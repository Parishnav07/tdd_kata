import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';

/** HTTP adapter for event endpoints. Authentication is applied by the caller. */
export function eventRoutes({ eventService }) {
  const router = Router();

  router.get('/', async (req, res) => {
    res.json(await eventService.listUpcoming());
  });

  router.get('/search', async (req, res) => {
    res.json(await eventService.search(req.query));
  });

  router.post('/', requireAdmin, async (req, res) => {
    res.status(201).json(await eventService.create(req.body));
  });

  router.put('/:id', requireAdmin, async (req, res) => {
    res.json(await eventService.update(req.params.id, req.body));
  });

  router.post('/:id/add-seats', requireAdmin, async (req, res) => {
    res.json(await eventService.addSeats(req.params.id, req.body));
  });

  router.delete('/:id', requireAdmin, async (req, res) => {
    await eventService.remove(req.params.id);
    res.status(204).end();
  });

  return router;
}
