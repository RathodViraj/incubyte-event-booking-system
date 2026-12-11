import { PricingService } from '../../src/modules/pricing/pricing.service';

describe('PricingService (unit)', () => {
  const pricingService = new PricingService();

  it('calculates baseAmount, gstAmount, and totalPrice in INR for standard GST rates', () => {
    const result = pricingService.calculate({
      unitPrice: 500,
      tickets: 3,
      gstRate: 18,
    });

    expect(result).toEqual({
      currency: 'INR',
      unitPrice: 500,
      tickets: 3,
      baseAmount: 1500,
      gstRate: 18,
      gstAmount: 270,
      totalPrice: 1770,
    });
  });

  it('handles 0% GST and free tickets accurately', () => {
    expect(
      pricingService.calculate({
        unitPrice: 750,
        tickets: 2,
        gstRate: 0,
      })
    ).toEqual({
      currency: 'INR',
      unitPrice: 750,
      tickets: 2,
      baseAmount: 1500,
      gstRate: 0,
      gstAmount: 0,
      totalPrice: 1500,
    });

    expect(
      pricingService.calculate({
        unitPrice: 0,
        tickets: 4,
        gstRate: 18,
      })
    ).toEqual({
      currency: 'INR',
      unitPrice: 0,
      tickets: 4,
      baseAmount: 0,
      gstRate: 18,
      gstAmount: 0,
      totalPrice: 0,
    });
  });

  it('uses decimal-safe arithmetic and ROUND_HALF_UP to 2 decimal places', () => {
    // 499.99 * 3 = 1499.97; 18% of 1499.97 = 269.9946 -> 269.99; total = 1769.96
    expect(
      pricingService.calculate({
        unitPrice: 499.99,
        tickets: 3,
        gstRate: 18,
      })
    ).toEqual({
      currency: 'INR',
      unitPrice: 499.99,
      tickets: 3,
      baseAmount: 1499.97,
      gstRate: 18,
      gstAmount: 269.99,
      totalPrice: 1769.96,
    });

    // 100.50 * 1 = 100.50; 5% of 100.50 = 5.025 -> ROUND_HALF_UP -> 5.03; total = 105.53
    expect(
      pricingService.calculate({
        unitPrice: 100.5,
        tickets: 1,
        gstRate: 5,
      })
    ).toEqual({
      currency: 'INR',
      unitPrice: 100.5,
      tickets: 1,
      baseAmount: 100.5,
      gstRate: 5,
      gstAmount: 5.03,
      totalPrice: 105.53,
    });

    // Classic binary float edge case: 19.99 * 3 = 59.97, 12% = 7.1964 -> 7.20, total = 67.17
    expect(
      pricingService.calculate({
        unitPrice: 19.99,
        tickets: 3,
        gstRate: 12,
      })
    ).toEqual({
      currency: 'INR',
      unitPrice: 19.99,
      tickets: 3,
      baseAmount: 59.97,
      gstRate: 12,
      gstAmount: 7.2,
      totalPrice: 67.17,
    });
  });

  it('rejects negative unitPrice, out-of-range gstRate, or non-positive ticket counts', () => {
    expect(() =>
      pricingService.calculate({ unitPrice: -1, tickets: 1, gstRate: 18 })
    ).toThrow();
    expect(() =>
      pricingService.calculate({ unitPrice: 100, tickets: 1, gstRate: -0.1 })
    ).toThrow();
    expect(() =>
      pricingService.calculate({ unitPrice: 100, tickets: 1, gstRate: 100.1 })
    ).toThrow();
    expect(() =>
      pricingService.calculate({ unitPrice: 100, tickets: 0, gstRate: 18 })
    ).toThrow();
  });
});
