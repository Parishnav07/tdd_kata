import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { UnauthorizedError } from '../errors.js';

/** Issues and verifies the JWTs used for API authentication. */
export const tokenService = {
  sign(user) {
    return jwt.sign({ sub: user.id, role: user.role, name: user.name }, config.jwtSecret, {
      expiresIn: config.jwtExpiresIn,
    });
  },

  verify(token) {
    try {
      const payload = jwt.verify(token, config.jwtSecret);
      return { id: payload.sub, role: payload.role, name: payload.name };
    } catch {
      throw new UnauthorizedError('Your session is invalid or has expired. Please log in again.');
    }
  },
};
