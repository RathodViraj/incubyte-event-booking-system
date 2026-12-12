import {
  BookingEventSummary,
  BookingStatus,
  CheckInStatus,
} from '../bookings/booking.types';
import { IndividualTicketQrPayload } from '../bookings/ticketQr.service';
import { CurrencyCode } from '../pricing/pricing.service';

export type TicketTransferStatus =
  'pending' | 'accepted' | 'rejected' | 'cancelled';

export interface RecipientSuggestion {
  id: string;
  name: string;
  email: string;
}

export interface RecentRecipientSuggestion extends RecipientSuggestion {
  lastSharedAt: Date;
}

export interface RawOwnedTicketRecord {
  id: string;
  bookingId: string;
  eventId: string;
  eventCode: string;
  originalOwnerId: string;
  currentOwnerId: string;
  seatNumber: number;
  qrVersion: number;
  status: BookingStatus;
  checkInStatus: CheckInStatus;
  checkedInAt: Date | null;
  checkedInBy: string | null;
  ticketClassId: string | null;
  ticketClassName: string;
}

export interface OwnedTicketItem {
  id: string;
  bookingId: string;
  eventId: string;
  originalOwnerId: string;
  currentOwnerId: string;
  seatNumber: number;
  qrVersion: number;
  status: BookingStatus;
  checkInStatus: CheckInStatus;
  checkedInAt: Date | null;
  checkedInBy: string | null;
  ticketClassId: string | null;
  ticketClassName: string;
  qrPayload: IndividualTicketQrPayload | null;
  qrCodeDataUrl: string | null;
}

export interface TicketTransferItemDetail {
  ticketId: string;
  seatNumber: number;
}

export interface TicketTransferRecord {
  id: string;
  bookingId: string;
  eventId: string;
  event: BookingEventSummary;
  ticketClassName: string;
  ticketCount: number;
  status: TicketTransferStatus;
  transferredAt: Date;
  sender: RecipientSuggestion;
  recipient: RecipientSuggestion;
  originalOwner: RecipientSuggestion;
  tickets: TicketTransferItemDetail[];
}

export interface BookingSharedTransferSummary {
  id: string;
  recipient: RecipientSuggestion;
  ticketCount: number;
  status: TicketTransferStatus;
  transferredAt: Date;
  seatNumbers: number[];
}

export interface RawReceivedTicketRecord {
  id: string;
  bookingId: string;
  eventId: string;
  originalOwnerId: string;
  currentOwnerId: string;
  seatNumber: number;
  qrVersion: number;
  status: BookingStatus;
  checkInStatus: CheckInStatus;
  checkedInAt: Date | null;
  checkedInBy: string | null;
  ticketClassId: string | null;
  ticketClassName: string;
  bookedAt: Date;
  event: BookingEventSummary;
  originalOwner: RecipientSuggestion;
  sharedBy: RecipientSuggestion;
  transferredAt: Date;
  transferStatus: TicketTransferStatus;
}

export interface ReceivedTicketGroup {
  bookingId: string;
  eventId: string;
  event: BookingEventSummary;
  ticketClassId: string | null;
  ticketClassName: string;
  bookedAt: Date;
  status: BookingStatus;
  originalOwner: RecipientSuggestion;
  sharedBy: RecipientSuggestion;
  transferredAt: Date;
  transferStatus: TicketTransferStatus;
  ownedTickets: OwnedTicketItem[];
}

export interface DownloadableIndividualTicketPass {
  ticketId: string;
  bookingId: string;
  seatNumber: number;
  qrVersion: number;
  eventId: string;
  eventCode: string;
  eventName: string;
  venue: string;
  category: string;
  eventStart: Date;
  googleMapsUrl: string | null;
  bookedAt: Date;
  status: BookingStatus;
  checkInStatus: CheckInStatus;
  ticketClassId: string | null;
  ticketClassName: string;
  unitPrice: number;
  currency: CurrencyCode;
  originalOwner: RecipientSuggestion;
  currentOwner: RecipientSuggestion;
  sharedBy: RecipientSuggestion | null;
  qrPayload: IndividualTicketQrPayload;
  qrCodeDataUrl: string;
}

export interface SplitTicketsAtomicInput {
  bookingId: string;
  senderId: string;
  ticketIds: string[];
  recipientEmail: string;
  now: Date;
}

export interface SplitTicketsResult {
  transfer: TicketTransferRecord;
  remainingOwnedCount: number;
}
