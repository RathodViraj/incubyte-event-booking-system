import {
  bookingIdParamSchema,
  bookTicketsSchema,
} from '../../src/modules/bookings/booking.schema';

describe('Booking validation schemas (unit)', () => {
  describe('bookingIdParamSchema', () => {
    it('accepts a valid UUID', () => {
      expect(
        bookingIdParamSchema.safeParse({
          id: '11111111-1111-4111-8111-111111111111',
        }).success
      ).toBe(true);
    });

    it('rejects invalid UUID ids', () => {
      expect(bookingIdParamSchema.safeParse({ id: 'not-a-uuid' }).success).toBe(
        false
      );
    });
  });

  describe('bookTicketsSchema', () => {
    it('accepts positive whole numbers between 1 and 10 inclusive with optional ticketClassId', () => {
      expect(bookTicketsSchema.safeParse({ tickets: 1 }).success).toBe(true);
      expect(bookTicketsSchema.safeParse({ tickets: 5 }).success).toBe(true);
      expect(bookTicketsSchema.safeParse({ tickets: 10 }).success).toBe(true);
      expect(
        bookTicketsSchema.safeParse({
          tickets: 2,
          ticketClassId: '11111111-1111-4111-8111-111111111111',
        }).success
      ).toBe(true);
    });

    it('rejects zero, negative, above-max (> 10), fractional, missing, non-numeric tickets, and invalid ticketClassId', () => {
      expect(bookTicketsSchema.safeParse({ tickets: 0 }).success).toBe(false);
      expect(bookTicketsSchema.safeParse({ tickets: -3 }).success).toBe(false);
      expect(bookTicketsSchema.safeParse({ tickets: 11 }).success).toBe(false);
      expect(bookTicketsSchema.safeParse({ tickets: 2.5 }).success).toBe(false);
      expect(bookTicketsSchema.safeParse({ tickets: '2' }).success).toBe(false);
      expect(bookTicketsSchema.safeParse({ tickets: null }).success).toBe(
        false
      );
      expect(bookTicketsSchema.safeParse({}).success).toBe(false);
      expect(
        bookTicketsSchema.safeParse({
          tickets: 2,
          ticketClassId: 'not-a-uuid',
        }).success
      ).toBe(false);
    });
  });
});
