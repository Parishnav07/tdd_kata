import bcrypt from 'bcryptjs';
import { ConflictError, UnauthorizedError, ValidationError } from '../errors.js';
import { validate, requiredString, email, minLength } from '../validation/rules.js';

const SALT_ROUNDS = 10;

const registerSchema = {
  name: [requiredString('Name', { max: 100 })],
  email: [email],
  password: [minLength('Password', 6)],
};

const loginSchema = {
  email: [requiredString('Email')],
  password: [requiredString('Password')],
};

const normaliseEmail = (value) => value.trim().toLowerCase();

/** Strips private fields before a user leaves the service layer. */
const toPublicUser = ({ id, name, email: mail, role }) => ({ id, name, email: mail, role });

/**
 * Registration and login use-cases.
 * @param {object} deps.users user repository
 * @param {object} deps.tokens token service (sign)
 */
export function createAuthService({ users, tokens }) {
  const session = (user) => ({ token: tokens.sign(user), user: toPublicUser(user) });

  return {
    async register(input = {}) {
      const errors = validate(input, registerSchema);
      if (errors) throw new ValidationError('Invalid registration details', errors);

      const emailAddress = normaliseEmail(input.email);
      if (await users.findByEmail(emailAddress)) {
        throw new ConflictError('This email is already registered');
      }

      // Role is deliberately not taken from the input: self-registered users are never admins.
      const user = await users.create({
        name: input.name.trim(),
        email: emailAddress,
        passwordHash: await bcrypt.hash(input.password, SALT_ROUNDS),
      });
      return session(user);
    },

    async login(input = {}) {
      const errors = validate(input, loginSchema);
      if (errors) throw new ValidationError('Invalid login details', errors);

      const user = await users.findByEmail(normaliseEmail(input.email));
      const passwordMatches = user && (await bcrypt.compare(input.password, user.passwordHash));
      if (!passwordMatches) throw new UnauthorizedError('Invalid email or password');

      return session(user);
    },
  };
}
