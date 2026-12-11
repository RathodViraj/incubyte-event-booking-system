import { ERRORS } from '../../errors';
import { IEventImageRepository } from '../events/eventImage.repository';
import { CurrencyCode } from '../pricing/pricing.service';
import { IImageStorageProvider } from '../storage/imageStorage.types';
import { BookingStatus } from './booking.types';
import { IBookingRepository } from './booking.repository';
import { TicketQrPayload, TicketQrService } from './ticketQr.service';

export interface DownloadableTicketDto {
  bookingId: string;
  eventId: string;
  eventCode: string;
  eventName: string;
  venue: string;
  category: string;
  eventStart: Date;
  googleMapsUrl: string | null;
  bookedAt: Date;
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

/**
 * Generates downloadable single-image booking pass data including primary event media
 * and cryptographically signed QR check-in credentials.
 */
export class TicketService {
  constructor(
    private readonly bookingRepository: IBookingRepository,
    private readonly eventImageRepository: IEventImageRepository,
    private readonly imageStorageProvider: IImageStorageProvider,
    private readonly ticketQrService: TicketQrService = new TicketQrService()
  ) {}

  async getDownloadableTicket(
    bookingId: string,
    requesterUserId: string
  ): Promise<DownloadableTicketDto> {
    const booking = await this.bookingRepository.findByIdWithEvent(bookingId);
    if (!booking) {
      throw ERRORS.BOOKING_NOT_FOUND;
    }

    if (booking.userId !== requesterUserId) {
      throw ERRORS.BOOKING_OWNERSHIP_REQUIRED;
    }

    if (booking.status === 'cancelled') {
      throw ERRORS.TICKET_UNAVAILABLE_FOR_CANCELLED_BOOKING;
    }

    const primaryImage = await this.eventImageRepository.findPrimaryByEventId(
      booking.eventId
    );
    const primaryImageUrl = primaryImage
      ? this.imageStorageProvider.getPublicUrl(primaryImage.storageKey)
      : null;

    const { qrPayload, qrCodeDataUrl } =
      await this.ticketQrService.generateBookingQrBundle({
        bookingId: booking.id,
        eventId: booking.eventId,
        eventCode: booking.event.eventCode,
        ticketClassId: booking.ticketClassId,
        ticketClassName: booking.ticketClassName,
        tickets: booking.tickets,
        bookedAt: booking.bookedAt,
      });

    return {
      bookingId: booking.id,
      eventId: booking.eventId,
      eventCode: booking.event.eventCode,
      eventName: booking.event.name,
      venue: booking.event.venue,
      category: booking.event.category,
      eventStart: booking.event.eventStart,
      googleMapsUrl: booking.event.googleMapsUrl,
      bookedAt: booking.bookedAt,
      status: booking.status,
      ticketClassId: booking.ticketClassId,
      ticketClassName: booking.ticketClassName,
      tickets: booking.tickets,
      unitPrice: booking.unitPrice,
      baseAmount: booking.baseAmount,
      gstRate: booking.gstRate,
      gstAmount: booking.gstAmount,
      totalPrice: booking.totalPrice,
      currency: booking.currency,
      primaryImageUrl,
      qrPayload,
      qrCodeDataUrl,
    };
  }
}
