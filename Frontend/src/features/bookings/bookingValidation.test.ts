import { describe, expect, it } from 'vitest';
import {
  MAX_TICKETS_PER_BOOKING,
  validateTicketQuantity,
} from './bookingValidation';

describe('bookingValidation', () => {
  it('accepts valid positive whole integers within available seats and booking limit', () => {
    expect(validateTicketQuantity('1', 20)).toBeNull();
    expect(validateTicketQuantity(MAX_TICKETS_PER_BOOKING, 20)).toBeNull();
    expect(validateTicketQuantity('4', 4)).toBeNull();
  });

  it('rejects empty, zero, negative, fractional, and non-numeric quantities', () => {
    expect(validateTicketQuantity('', 10)).toMatch(/positive whole number/i);
    expect(validateTicketQuantity('0', 10)).toMatch(/at least 1/i);
    expect(validateTicketQuantity('-2', 10)).toMatch(/at least 1/i);
    expect(validateTicketQuantity('2.5', 10)).toMatch(/whole number/i);
    expect(validateTicketQuantity('abc', 10)).toMatch(/positive whole number/i);
  });

  it('rejects quantities exceeding per-booking cap or available seats', () => {
    expect(validateTicketQuantity('11', 50)).toMatch(/at most 10/i);
    expect(validateTicketQuantity('5', 3)).toMatch(/only 3 seats/i);
  });
});
