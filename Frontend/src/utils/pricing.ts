export interface InrPricingInput {
  unitPrice: number;
  tickets: number;
  gstRate: number;
}

export interface InrPricingBreakdown {
  currency: 'INR';
  unitPrice: number;
  tickets: number;
  baseAmount: number;
  gstRate: number;
  gstAmount: number;
  totalPrice: number;
}

/**
 * Computes INR base amount, GST amount, and final payable amount
 * using integer-paise arithmetic and half-up rounding to 2 decimal places.
 */
export function calculateInrPricing(
  input: InrPricingInput
): InrPricingBreakdown {
  const safePrice = Number.isFinite(input.unitPrice)
    ? Math.max(0, input.unitPrice)
    : 0;
  const safeTickets =
    Number.isFinite(input.tickets) && input.tickets > 0
      ? Math.trunc(input.tickets)
      : 0;
  const safeGst = Number.isFinite(input.gstRate)
    ? Math.min(100, Math.max(0, input.gstRate))
    : 0;

  const unitPaise = Math.round(safePrice * 100);
  const basePaise = unitPaise * safeTickets;
  const gstBasisPoints = Math.round(safeGst * 100);
  const gstPaise = Math.round((basePaise * gstBasisPoints) / 10000);
  const totalPaise = basePaise + gstPaise;

  return {
    currency: 'INR',
    unitPrice: unitPaise / 100,
    tickets: safeTickets,
    baseAmount: basePaise / 100,
    gstRate: gstBasisPoints / 100,
    gstAmount: gstPaise / 100,
    totalPrice: totalPaise / 100,
  };
}

/**
 * Resolves the lowest price among still-available ticket classes, falling back
 * to the lowest defined class price or the event base ticket price.
 */
export function getLowestAvailableTicketPrice(event: {
  ticketPrice: number;
  ticketClasses?: Array<{ price: number; availableSeats: number }>;
}): number {
  const classes = event.ticketClasses ?? [];
  if (classes.length === 0) {
    return event.ticketPrice;
  }
  const availableClasses = classes.filter((tc) => tc.availableSeats > 0);
  const pool = availableClasses.length > 0 ? availableClasses : classes;
  return Math.min(...pool.map((tc) => tc.price));
}
