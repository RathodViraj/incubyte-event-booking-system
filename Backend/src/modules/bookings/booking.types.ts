export const MIN_TICKETS_PER_BOOKING = 1;
export const MAX_TICKETS_PER_BOOKING = 10;

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventStart: Date;
  ticketPrice: number;
  availableSeats: number;
}

export interface BookingEntity {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: Date;
  updatedAt: Date;
}

export interface BookingWithEventEntity extends BookingEntity {
  event: BookingEventSummary;
}

export interface CreateBookingAtomicInput {
  userId: string;
  eventId: string;
  tickets: number;
  now: Date;
}

export interface CancelBookingAtomicInput {
  bookingId: string;
  userId: string;
  now: Date;
}
