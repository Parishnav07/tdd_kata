import { ForbiddenError, UnauthorizedError } from '../errors.js';

/**
 * Requires a valid `Authorization: Bearer <jwt>` header and exposes the
 * caller as `req.user = { id, role, name }`.
 */
export const authenticate = (tokens) => (req, res, next) => {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new UnauthorizedError();
  req.user = tokens.verify(token);
  next();
};

/** Allows the request through only if the authenticated user has `role`. */
export const requireRole = (role) => (req, res, next) => {
  if (req.user?.role !== role) {
    throw new ForbiddenError(`Only ${role}s can perform this action`);
  }
  next();
};

export const requireAdmin = requireRole('admin');
