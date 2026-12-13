import { AppError } from '../errors.js';

/** Responds 404 for any route that was not matched. */
export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
}

/**
 * Converts thrown errors into a consistent JSON shape: `{ error, details? }`.
 * Unknown errors are logged and hidden behind a generic 500 message.
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    const body = { error: err.message };
    if (err.details) body.details = err.details;
    return res.status(err.status).json(body);
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Something went wrong. Please try again later.' });
}
