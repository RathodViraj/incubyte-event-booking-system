import { describe, expect, it } from 'vitest';
import { formatCurrency } from './formatters';
import { calculateInrPricing, getLowestAvailableTicketPrice } from './pricing';

describe('INR currency formatting & GST pricing calculation', () => {
  it('formats monetary values in INR with ₹ symbol', () => {
    expect(formatCurrency(99.5)).toContain('₹');
    expect(formatCurrency(99.5)).toContain('99.50');
    expect(formatCurrency(1499.97)).toBe('₹1,499.97');
  });

  it('calculates baseAmount, gstAmount, and totalPrice with decimal-safe half-up rounding', () => {
    expect(
      calculateInrPricing({ unitPrice: 499.99, tickets: 3, gstRate: 18 })
    ).toEqual({
      currency: 'INR',
      unitPrice: 499.99,
      tickets: 3,
      baseAmount: 1499.97,
      gstRate: 18,
      gstAmount: 269.99,
      totalPrice: 1769.96,
    });

    expect(
      calculateInrPricing({ unitPrice: 100.5, tickets: 1, gstRate: 5 })
    ).toEqual({
      currency: 'INR',
      unitPrice: 100.5,
      tickets: 1,
      baseAmount: 100.5,
      gstRate: 5,
      gstAmount: 5.03,
      totalPrice: 105.53,
    });
  });

  it('picks lowest available ticket class price and falls back when sold out or flat priced', () => {
    expect(
      getLowestAvailableTicketPrice({
        ticketPrice: 99,
        ticketClasses: [
          { price: 99, availableSeats: 0 },
          { price: 249, availableSeats: 5 },
          { price: 499, availableSeats: 2 },
        ],
      })
    ).toBe(249);

    expect(
      getLowestAvailableTicketPrice({
        ticketPrice: 150,
        ticketClasses: [
          { price: 150, availableSeats: 0 },
          { price: 300, availableSeats: 0 },
        ],
      })
    ).toBe(150);

    expect(getLowestAvailableTicketPrice({ ticketPrice: 75 })).toBe(75);
  });
});
