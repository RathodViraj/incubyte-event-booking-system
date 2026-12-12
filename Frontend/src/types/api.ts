export type UserRole = 'user' | 'admin' | 'event_staff';
export type CurrencyCode = 'INR';
export type EventSortBy = 'date' | 'most_hyped';
export type HypeInterval = '24h' | '3d' | '7d';
export type CheckInStatus = 'not_checked_in' | 'checked_in';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface TicketClassItem {
  id: string;
  eventId: string;
  name: string;
  price: number;
  availableSeats: number;
  currency: CurrencyCode;
  createdAt: string;
  updatedAt: string;
}

export interface TicketClassPayloadItem {
  id?: string;
  name: string;
  price: number;
  availableSeats: number;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  description?: string | null;
  eventStart: string;
  googleMapsUrl?: string | null;
  gstRate?: number;
  currency?: CurrencyCode;
  ticketPrice: number;
  availableSeats: number;
  ticketClasses?: TicketClassItem[];
  hypeCount?: number;
  intervalHypeCount?: number;
  hasHyped?: boolean;
  bookedTickets?: number;
  totalCapacity?: number;
  bookingPercentage?: number;
  createdAt: string;
  updatedAt: string;
}

export interface HypeEventResponseData {
  hype: {
    id: string;
    eventId: string;
    userId: string;
    createdAt: string;
  };
  hypeCount: number;
  hasHyped: boolean;
}

export interface HypedEventsListResponseData {
  events: EventItem[];
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventStart: string;
  googleMapsUrl?: string | null;
  gstRate?: number;
  currency?: CurrencyCode;
  ticketPrice: number;
  availableSeats: number;
}

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  ticketClassId?: string | null;
  ticketClassName?: string;
  tickets: number;
  unitPrice?: number;
  baseAmount?: number;
  gstRate?: number;
  gstAmount?: number;
  totalPrice: number;
  currency?: CurrencyCode;
  status: BookingStatus;
  checkInStatus?: CheckInStatus;
  checkedInAt?: string | null;
  checkedInBy?: string | null;
  bookedAt: string;
  updatedAt: string;
  event?: BookingEventSummary;
  qrPayload?: TicketQrPayload | null;
  qrCodeDataUrl?: string | null;
  ownedTicketsCount?: number;
  sharedTicketsCount?: number;
  isSplit?: boolean;
  ownedTickets?: OwnedTicketItem[];
  sharedTransfers?: BookingSharedTransferSummary[];
}

export interface IndividualTicketQrPayload {
  v: 2;
  type: 'billet_individual_ticket';
  ticketId: string;
  bookingId: string;
  eventId: string;
  eventCode: string;
  ticketClassId: string | null;
  ticketClassName: string;
  seatNumber: number;
  qrVersion: number;
  sig: string;
}

export type TicketTransferStatus =
  'pending' | 'accepted' | 'rejected' | 'cancelled';

export interface RecipientSuggestion {
  id: string;
  name: string;
  email: string;
}

export interface RecentRecipientSuggestion extends RecipientSuggestion {
  lastSharedAt: string;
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
  checkedInAt: string | null;
  checkedInBy: string | null;
  ticketClassId: string | null;
  ticketClassName: string;
  qrPayload: IndividualTicketQrPayload | null;
  qrCodeDataUrl: string | null;
}

export interface BookingSharedTransferSummary {
  id: string;
  recipient: RecipientSuggestion;
  ticketCount: number;
  status: TicketTransferStatus;
  transferredAt: string;
  seatNumbers: number[];
}

export interface TicketTransferRecord {
  id: string;
  bookingId: string;
  eventId: string;
  event: BookingEventSummary;
  ticketClassName: string;
  ticketCount: number;
  status: TicketTransferStatus;
  transferredAt: string;
  sender: RecipientSuggestion;
  recipient: RecipientSuggestion;
  originalOwner: RecipientSuggestion;
  tickets: Array<{ ticketId: string; seatNumber: number }>;
}

export interface ReceivedTicketGroup {
  bookingId: string;
  eventId: string;
  event: BookingEventSummary;
  ticketClassId: string | null;
  ticketClassName: string;
  bookedAt: string;
  status: BookingStatus;
  originalOwner: RecipientSuggestion;
  sharedBy: RecipientSuggestion;
  transferredAt: string;
  transferStatus: TicketTransferStatus;
  ownedTickets: OwnedTicketItem[];
}

export interface SplitTicketsRequest {
  ticketIds: string[];
  recipientEmail: string;
}

export interface SplitTicketsResponseData {
  transfer: TicketTransferRecord;
  remainingOwnedCount: number;
}

export interface TicketQrPayload {
  v: 1;
  type: 'billet_ticket';
  bookingId: string;
  eventId: string;
  eventCode: string;
  ticketClassId: string | null;
  ticketClassName: string;
  tickets: number;
  bookedAt: string;
  sig: string;
}

export interface DownloadableTicket {
  bookingId: string;
  eventId: string;
  eventCode: string;
  eventName: string;
  venue: string;
  category: string;
  eventStart: string;
  googleMapsUrl: string | null;
  bookedAt: string;
  status: BookingStatus;
  ticketClassId: string | null;
  ticketClassName: string;
  tickets: number;
  unitPrice: number;
  baseAmount: number;
  gstRate: number;
  gstAmount: number;
  totalPrice: number;
  currency: CurrencyCode;
  primaryImageUrl: string | null;
  qrPayload: TicketQrPayload;
  qrCodeDataUrl: string;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorDetail {
  field?: string;
  path?: string;
  message: string;
}

export interface ApiErrorPayload {
  code: number;
  message: string;
  details?: ApiErrorDetail[];
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorPayload;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

export interface RegisterResponseData {
  user: User;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponseData {
  user: User;
  token: string;
  refreshToken?: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface LogoutRequest {
  refreshToken?: string;
}

export interface LogoutResponseData {
  message: string;
}

export interface EventSearchFilters {
  name: string;
  venue: string;
  category: string;
  startDate: string;
  endDate: string;
  minPrice: string;
  maxPrice: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface EventsListResponseData {
  events: EventItem[];
  pagination: PaginationMeta;
}

export interface BookTicketsRequest {
  tickets: number;
  ticketClassId?: string;
}

export interface BookingResponseData {
  booking: Booking;
}

export interface BookingsListResponseData {
  bookings: Booking[];
  receivedTicketGroups?: ReceivedTicketGroup[];
}

export interface TicketResponseData {
  ticket: DownloadableTicket;
}

export interface CreateEventRequest {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  description?: string | null;
  eventStart: string;
  googleMapsUrl?: string | null;
  gstRate?: number;
  ticketPrice?: number;
  availableSeats?: number;
  ticketClasses?: TicketClassPayloadItem[];
}

export type UpdateEventRequest = Partial<CreateEventRequest>;

export interface AddSeatsRequest {
  seats: number;
  ticketClassId?: string;
}

export interface EventResponseData {
  event: EventItem;
}

export interface DeleteEventResponseData {
  id: string;
}

export interface EventImage {
  id: string;
  eventId: string;
  url: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  isPrimary: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface EventImagesResponseData {
  eventId: string;
  images: EventImage[];
  primaryImage: EventImage | null;
}

export interface ReplaceEventImageResponseData {
  image: EventImage;
  images: EventImage[];
  primaryImage: EventImage | null;
}

export interface DeleteEventImageResponseData {
  deletedImageId: string;
  images: EventImage[];
  primaryImage: EventImage | null;
}

export interface StaffAssignedEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventStart: string;
  availableSeats: number;
  totalCapacity: number;
  bookedTickets: number;
  confirmedBookingsCount: number;
  checkedInBookingsCount: number;
  confirmedTicketsCount: number;
  checkedInTicketsCount: number;
}

export interface StaffAccount extends User {
  assignedEvents: StaffAssignedEventSummary[];
}

export interface CreateStaffRequest {
  name: string;
  email: string;
  password: string;
  eventIds?: string[];
}

export interface UpdateStaffRequest {
  name?: string;
  password?: string;
  eventIds?: string[];
}

export interface StaffListResponseData {
  staff: StaffAccount[];
}

export interface StaffResponseData {
  staff: StaffAccount;
}

export interface DeleteStaffResponseData {
  id: string;
}

export interface StaffAssignedEventsResponseData {
  events: StaffAssignedEventSummary[];
}

export interface StaffAssignedEventResponseData {
  event: StaffAssignedEventSummary;
}

export type TicketVerificationStatus =
  'valid' | 'already_checked_in' | 'cancelled';

export interface VerifiedTicketBookingDetails {
  bookingId: string;
  eventId: string;
  eventCode: string;
  eventName: string;
  venue: string;
  eventStart: string;
  attendeeName: string;
  attendeeEmail: string;
  ticketClassId: string | null;
  ticketClassName: string;
  tickets: number;
  totalPrice: number;
  currency: CurrencyCode;
  status: BookingStatus;
  checkInStatus: CheckInStatus;
  checkedInAt: string | null;
  checkedInBy: string | null;
  bookedAt: string;
}

export interface TicketVerificationResponseData {
  verificationStatus: TicketVerificationStatus;
  canCheckIn: boolean;
  message: string;
  booking: VerifiedTicketBookingDetails;
}

export interface CheckInResponseData {
  booking: VerifiedTicketBookingDetails;
  message: string;
}
