/**
 * Tiny, dependency-free validation toolkit.
 * Each rule returns an error message string, or null when the value is valid.
 */

export const isBlank = (value) => value === undefined || value === null || String(value).trim() === '';

export const requiredString = (label, { max = 255 } = {}) => (value) => {
  if (typeof value !== 'string' || value.trim() === '') return `${label} is required`;
  if (value.trim().length > max) return `${label} must be at most ${max} characters`;
  return null;
};

export const email = (value) => {
  if (typeof value !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
    return 'A valid email address is required';
  }
  return null;
};

export const minLength = (label, min) => (value) =>
  typeof value === 'string' && value.length >= min ? null : `${label} must be at least ${min} characters`;

export const wholeNumber = (label, { min = 0 } = {}) => (value) =>
  Number.isInteger(value) && value >= min ? null : `${label} must be a whole number of at least ${min}`;

export const nonNegativeNumber = (label) => (value) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? null : `${label} must be a number of 0 or more`;

export const oneOf = (label, allowed) => (value) =>
  allowed.includes(value) ? null : `${label} must be one of: ${allowed.join(', ')}`;

export const isoDate = (label) => (value) =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? null : `${label} must be a valid date and time`;

/**
 * Runs `schema` (field -> rule[]) against `data`.
 * @param {object} options.partial when true, absent fields are skipped (used for updates)
 * @returns {object|null} a map of field -> first error message, or null if valid
 */
export function validate(data, schema, { partial = false } = {}) {
  const errors = {};
  for (const [field, rules] of Object.entries(schema)) {
    if (partial && data[field] === undefined) continue;
    for (const rule of rules) {
      const message = rule(data[field]);
      if (message) {
        errors[field] = message;
        break;
      }
    }
  }
  return Object.keys(errors).length ? errors : null;
}
