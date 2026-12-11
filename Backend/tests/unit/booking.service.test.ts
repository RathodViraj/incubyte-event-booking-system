import { ERRORS } from '../../src/errors';
import { IBookingRepository } from '../../src/modules/bookings/booking.repository';
import { BookingService } from '../../src/modules/bookings/booking.service';
import { BookingWithEventEntity } from '../../src/modules/bookings/booking.types';

describe('BookingService (unit)', () => {
  let mockBookingRepository: jest.Mocked<IBookingRepository>;
  let bookingService: BookingService;

  const fixedNow = new Date('2026-12-11T12:00:00.000Z');
  const futureDate = new Date('2027-02-01T18:00:00.000Z');
  const userId = '11111111-1111-4111-8111-111111111111';
  const eventId = '22222222-2222-4222-8222-222222222222';
  const bookingId = '33333333-3333-4333-8333-333333333333';

  const sampleBooking: BookingWithEventEntity = {
    id: bookingId,
    userId,
    eventId,
    tickets: 3,
    totalPrice: 149.97,
    status: 'confirmed',
    bookedAt: fixedNow,
    updatedAt: fixedNow,
    event: {
      id: eventId,
      eventCode: 'CONF-2027',
      name: 'Tech Conference',
      venue: 'Grand Hall',
      category: 'conference',
      eventStart: futureDate,
      ticketPrice: 49.99,
      availableSeats: 97,
    },
  };

  beforeEach(() => {
    mockBookingRepository = {
      createBookingAtomic: jest.fn(),
      findByUserId: jest.fn(),
    };

    bookingService = new BookingService(mockBookingRepository, () => fixedNow);
  });

  describe('bookTickets', () => {
    it('delegates atomic booking creation with userId, eventId, tickets, and current timestamp', async () => {
      mockBookingRepository.createBookingAtomic.mockResolvedValue(
        sampleBooking
      );

      const result = await bookingService.bookTickets(userId, eventId, 3);

      expect(mockBookingRepository.createBookingAtomic).toHaveBeenCalledWith({
        userId,
        eventId,
        tickets: 3,
        now: fixedNow,
      });
      expect(result).toEqual(sampleBooking);
    });

    it('rejects zero, negative, above-max (> 10), fractional, and non-finite ticket counts with INVALID_TICKET_COUNT', async () => {
      for (const invalidTickets of [0, -1, 11, 1.5, Number.NaN]) {
        await expect(
          bookingService.bookTickets(userId, eventId, invalidTickets)
        ).rejects.toBe(ERRORS.INVALID_TICKET_COUNT);
      }

      expect(mockBookingRepository.createBookingAtomic).not.toHaveBeenCalled();
    });

    it('propagates domain errors from the repository (sold out, insufficient seats, already started, not found)', async () => {
      for (const domainError of [
        ERRORS.EVENT_NOT_FOUND,
        ERRORS.EVENT_ALREADY_STARTED,
        ERRORS.EVENT_SOLD_OUT,
        ERRORS.INSUFFICIENT_SEATS,
      ]) {
        mockBookingRepository.createBookingAtomic.mockRejectedValueOnce(
          domainError
        );
        await expect(
          bookingService.bookTickets(userId, eventId, 2)
        ).rejects.toBe(domainError);
      }
    });
  });

  describe('getUserBookings', () => {
    it('returns only the bookings belonging to the specified user', async () => {
      mockBookingRepository.findByUserId.mockResolvedValue([sampleBooking]);

      const bookings = await bookingService.getUserBookings(userId);

      expect(mockBookingRepository.findByUserId).toHaveBeenCalledWith(userId);
      expect(bookings).toEqual([sampleBooking]);
    });

    it('returns an empty array when the user has no bookings', async () => {
      mockBookingRepository.findByUserId.mockResolvedValue([]);

      const bookings = await bookingService.getUserBookings(userId);

      expect(mockBookingRepository.findByUserId).toHaveBeenCalledWith(userId);
      expect(bookings).toEqual([]);
    });
  });
});
