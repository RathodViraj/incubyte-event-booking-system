export const MIN_TICKETS_PER_BOOKING = 1;
export const MAX_TICKETS_PER_BOOKING = 10;

export function validateTicketQuantity(
  rawValue: string | number,
  availableSeats: number
): string | null {
  const stringVal = String(rawValue).trim();
  if (!stringVal) {
    return 'Ticket count must be a positive whole number';
  }

  const parsed = Number(stringVal);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
    return 'Ticket count must be a positive whole number';
  }

  if (parsed < MIN_TICKETS_PER_BOOKING) {
    return `Ticket count must be at least ${MIN_TICKETS_PER_BOOKING}`;
  }

  if (parsed > MAX_TICKETS_PER_BOOKING) {
    return `Ticket count can be at most ${MAX_TICKETS_PER_BOOKING} per booking`;
  }

  if (parsed > availableSeats) {
    return `Only ${availableSeats} seats remaining for this event`;
  }

  return null;
}
