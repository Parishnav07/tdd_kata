import { describe, it, expect } from 'vitest';
import { formatPrice, formatDateTime, seatsLabel } from './format';

describe('formatting helpers', () => {
  it('formats prices as currency with two decimals', () => {
    expect(formatPrice(49.5)).toBe('$49.50');
    expect(formatPrice(0)).toBe('Free');
    expect(formatPrice(1200)).toBe('$1,200.00');
  });

  it('formats a date-time in a readable way', () => {
    const text = formatDateTime('2027-07-01T18:30:00Z');
    expect(text).toMatch(/2027/);
    expect(text).toMatch(/Jul/);
  });

  it('pluralises seat counts', () => {
    expect(seatsLabel(0)).toBe('Sold out');
    expect(seatsLabel(1)).toBe('1 seat left');
    expect(seatsLabel(42)).toBe('42 seats left');
  });
});
