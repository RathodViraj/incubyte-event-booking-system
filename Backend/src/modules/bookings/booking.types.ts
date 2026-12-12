import { CurrencyCode } from '../pricing/pricing.service';

export const MIN_TICKETS_PER_BOOKING = 1;
export const MAX_TICKETS_PER_BOOKING = 10;

export type BookingStatus = 'confirmed' | 'cancelled';
export type CheckInStatus = 'not_checked_in' | 'checked_in';

export interface BookingEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventStart: Date;
  googleMapsUrl: string | null;
  gstRate: number;
  currency: CurrencyCode;
  ticketPrice: number;
  availableSeats: number;
}

export interface BookingEntity {
  id: string;
  userId: string;
  eventId: string;
  ticketClassId: string | null;
  ticketClassName: string;
  tickets: number;
  unitPrice: number;
  baseAmount: number;
  gstRate: number;
  gstAmount: number;
  totalPrice: number;
  currency: CurrencyCode;
  status: BookingStatus;
  checkInStatus: CheckInStatus;
  checkedInAt: Date | null;
  checkedInBy: string | null;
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
  ticketClassId?: string;
  now: Date;
}

export interface CancelBookingAtomicInput {
  bookingId: string;
  userId: string;
  now: Date;
}
