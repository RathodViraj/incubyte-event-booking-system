import { ERRORS } from '../../errors';
import { IBookingRepository } from './booking.repository';
import {
  BookingWithEventEntity,
  MAX_TICKETS_PER_BOOKING,
  MIN_TICKETS_PER_BOOKING,
} from './booking.types';

export class BookingService {
  constructor(
    private readonly bookingRepository: IBookingRepository,
    private readonly nowProvider: () => Date = () => new Date()
  ) {}

  async bookTickets(
    userId: string,
    eventId: string,
    tickets: number
  ): Promise<BookingWithEventEntity> {
    if (
      !Number.isInteger(tickets) ||
      tickets < MIN_TICKETS_PER_BOOKING ||
      tickets > MAX_TICKETS_PER_BOOKING
    ) {
      throw ERRORS.INVALID_TICKET_COUNT;
    }

    return this.bookingRepository.createBookingAtomic({
      userId,
      eventId,
      tickets,
      now: this.nowProvider(),
    });
  }

  async getUserBookings(userId: string): Promise<BookingWithEventEntity[]> {
    return this.bookingRepository.findByUserId(userId);
  }

  async cancelBooking(
    bookingId: string,
    userId: string
  ): Promise<BookingWithEventEntity> {
    return this.bookingRepository.cancelBookingAtomic({
      bookingId,
      userId,
      now: this.nowProvider(),
    });
  }
}
