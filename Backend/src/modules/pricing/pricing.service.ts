import { Prisma } from '@prisma/client';
import { ERRORS } from '../../errors';

export const DEFAULT_CURRENCY = 'INR' as const;
export type CurrencyCode = typeof DEFAULT_CURRENCY;

export interface PricingInput {
  unitPrice: number | string | Prisma.Decimal;
  tickets: number;
  gstRate: number | string | Prisma.Decimal;
}

export interface PricingDecimalBreakdown {
  currency: CurrencyCode;
  unitPrice: Prisma.Decimal;
  tickets: number;
  baseAmount: Prisma.Decimal;
  gstRate: Prisma.Decimal;
  gstAmount: Prisma.Decimal;
  totalPrice: Prisma.Decimal;
}

export interface PricingBreakdown {
  currency: CurrencyCode;
  unitPrice: number;
  tickets: number;
  baseAmount: number;
  gstRate: number;
  gstAmount: number;
  totalPrice: number;
}

/**
 * Reusable decimal-safe pricing service for INR monetary calculations and GST.
 * Uses Prisma.Decimal (decimal.js) with ROUND_HALF_UP to 2 decimal places.
 */
export class PricingService {
  calculateDecimals(input: PricingInput): PricingDecimalBreakdown {
    if (!Number.isInteger(input.tickets) || input.tickets < 1) {
      throw ERRORS.INVALID_TICKET_COUNT;
    }

    const unitPrice = new Prisma.Decimal(
      input.unitPrice.toString()
    ).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    const gstRate = new Prisma.Decimal(
      input.gstRate.toString()
    ).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

    if (unitPrice.isNegative()) {
      throw ERRORS.VALIDATION_ERROR.withDetails([
        {
          location: 'body',
          field: 'unitPrice',
          message: 'Unit price cannot be negative',
        },
      ]);
    }

    if (gstRate.isNegative() || gstRate.greaterThan(100)) {
      throw ERRORS.VALIDATION_ERROR.withDetails([
        {
          location: 'body',
          field: 'gstRate',
          message: 'GST rate must be between 0 and 100',
        },
      ]);
    }

    const baseAmount = unitPrice
      .mul(input.tickets)
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    const gstAmount = baseAmount
      .mul(gstRate)
      .div(100)
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    const totalPrice = baseAmount
      .add(gstAmount)
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

    return {
      currency: DEFAULT_CURRENCY,
      unitPrice,
      tickets: input.tickets,
      baseAmount,
      gstRate,
      gstAmount,
      totalPrice,
    };
  }

  calculate(input: PricingInput): PricingBreakdown {
    const decimals = this.calculateDecimals(input);
    return {
      currency: decimals.currency,
      unitPrice: Number(decimals.unitPrice),
      tickets: decimals.tickets,
      baseAmount: Number(decimals.baseAmount),
      gstRate: Number(decimals.gstRate),
      gstAmount: Number(decimals.gstAmount),
      totalPrice: Number(decimals.totalPrice),
    };
  }
}
