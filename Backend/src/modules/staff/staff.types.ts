import { BookingStatus, CheckInStatus } from '../bookings/booking.types';
import { CurrencyCode } from '../pricing/pricing.service';
import { SafeUser } from '../users/user.types';

export interface StaffAssignedEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventStart: Date;
  availableSeats: number;
  totalCapacity: number;
  bookedTickets: number;
  confirmedBookingsCount: number;
  checkedInBookingsCount: number;
  confirmedTicketsCount: number;
  checkedInTicketsCount: number;
}

export interface StaffAccountWithEvents extends SafeUser {
  assignedEvents: StaffAssignedEventSummary[];
}

export interface CreateStaffAccountInput {
  name: string;
  email: string;
  password: string;
  eventIds?: string[];
}

export interface UpdateStaffAccountInput {
  name?: string;
  password?: string;
  eventIds?: string[];
}

export interface CreateStaffRepositoryInput {
  name: string;
  email: string;
  passwordHash: string;
  assignedBy: string;
  eventIds: string[];
}

export interface UpdateStaffRepositoryInput {
  name?: string;
  passwordHash?: string;
  eventIds?: string[];
  assignedBy?: string;
}

export type TicketVerificationStatus =
  'valid' | 'already_checked_in' | 'cancelled';

export interface VerifiedTicketBookingDetails {
  bookingId: string;
  ticketId?: string;
  seatNumber?: number;
  qrVersion?: number;
  isSplit?: boolean;
  eventId: string;
  eventCode: string;
  eventName: string;
  venue: string;
  eventStart: Date;
  attendeeName: string;
  attendeeEmail: string;
  ticketClassId: string | null;
  ticketClassName: string;
  tickets: number;
  totalPrice: number;
  currency: CurrencyCode;
  status: BookingStatus;
  checkInStatus: CheckInStatus;
  checkedInAt: Date | null;
  checkedInBy: string | null;
  bookedAt: Date;
}

export interface TicketVerificationResponse {
  verificationStatus: TicketVerificationStatus;
  canCheckIn: boolean;
  message: string;
  booking: VerifiedTicketBookingDetails;
}

export interface CheckInBookingResult {
  booking: VerifiedTicketBookingDetails;
  message: string;
}

export interface CheckInBookingAtomicInput {
  bookingId: string;
  eventId: string;
  staffId: string;
  now: Date;
}

export interface CheckInIndividualTicketAtomicInput {
  ticketId: string;
  bookingId: string;
  eventId: string;
  qrVersion: number;
  staffId: string;
  now: Date;
}
