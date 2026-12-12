import { ERRORS } from '../../errors';
import { TicketQrService } from '../bookings/ticketQr.service';
import { DEFAULT_CURRENCY } from '../pricing/pricing.service';
import { ITicketSplitRepository } from './ticketSplit.repository';
import {
  DownloadableIndividualTicketPass,
  OwnedTicketItem,
  RawOwnedTicketRecord,
  ReceivedTicketGroup,
  RecentRecipientSuggestion,
  RecipientSuggestion,
  SplitTicketsResult,
  TicketTransferRecord,
} from './ticketSplit.types';

const RECENT_RECIPIENTS_LIMIT = 3;

/**
 * Orchestrates ticket splitting/sharing, recipient discovery, transfer history,
 * and individual ticket QR bundle generation.
 */
export class TicketSplitService {
  constructor(
    private readonly repository: ITicketSplitRepository,
    private readonly ticketQrService: TicketQrService = new TicketQrService(),
    private readonly nowProvider: () => Date = () => new Date()
  ) {}

  async splitTickets(
    bookingId: string,
    senderId: string,
    senderEmail: string,
    ticketIds: string[],
    recipientEmail: string
  ): Promise<SplitTicketsResult> {
    const uniqueTicketIds = Array.from(new Set(ticketIds));
    if (uniqueTicketIds.length === 0) {
      throw ERRORS.INVALID_SPLIT_SELECTION;
    }

    const normalizedRecipientEmail = recipientEmail.trim().toLowerCase();
    if (normalizedRecipientEmail === senderEmail.trim().toLowerCase()) {
      throw ERRORS.SELF_SHARE_NOT_ALLOWED;
    }

    return this.repository.splitTicketsAtomic({
      bookingId,
      senderId,
      ticketIds: uniqueTicketIds,
      recipientEmail: normalizedRecipientEmail,
      now: this.nowProvider(),
    });
  }

  async searchRecipients(
    query: string,
    requesterId: string,
    limit: number = 8
  ): Promise<RecipientSuggestion[]> {
    const trimmed = query.trim();
    if (!trimmed) {
      return [];
    }
    return this.repository.searchRecipients(trimmed, requesterId, limit);
  }

  async getRecentRecipients(
    requesterId: string
  ): Promise<RecentRecipientSuggestion[]> {
    return this.repository.findRecentRecipients(
      requesterId,
      RECENT_RECIPIENTS_LIMIT
    );
  }

  async getSentTransfers(requesterId: string): Promise<TicketTransferRecord[]> {
    return this.repository.findSentTransfers(requesterId);
  }

  async getReceivedTransfers(
    requesterId: string
  ): Promise<TicketTransferRecord[]> {
    return this.repository.findReceivedTransfers(requesterId);
  }

  async buildOwnedTicketItem(
    raw: Omit<RawOwnedTicketRecord, 'eventCode'>,
    eventCode: string
  ): Promise<OwnedTicketItem> {
    if (raw.status !== 'confirmed') {
      return {
        ...raw,
        qrPayload: null,
        qrCodeDataUrl: null,
      };
    }

    const { qrPayload, qrCodeDataUrl } =
      await this.ticketQrService.generateIndividualTicketQrBundle({
        ticketId: raw.id,
        bookingId: raw.bookingId,
        eventId: raw.eventId,
        eventCode,
        ticketClassId: raw.ticketClassId,
        ticketClassName: raw.ticketClassName,
        seatNumber: raw.seatNumber,
        qrVersion: raw.qrVersion,
      });

    return {
      ...raw,
      qrPayload,
      qrCodeDataUrl,
    };
  }

  async getOwnedTicketsMapForBookings(
    userId: string,
    bookingIds: string[]
  ): Promise<Map<string, OwnedTicketItem[]>> {
    const rawMap = await this.repository.findOwnedTicketsByBookingIds(
      userId,
      bookingIds
    );
    const result = new Map<string, OwnedTicketItem[]>();

    for (const [bookingId, records] of rawMap.entries()) {
      const enriched = await Promise.all(
        records.map((rec) => this.buildOwnedTicketItem(rec, rec.eventCode))
      );
      result.set(bookingId, enriched);
    }

    return result;
  }

  async getReceivedTicketGroups(
    userId: string
  ): Promise<ReceivedTicketGroup[]> {
    const rawRecords = await this.repository.findReceivedTicketsForUser(userId);
    const groupsByBooking = new Map<string, ReceivedTicketGroup>();

    for (const record of rawRecords) {
      const ownedItem = await this.buildOwnedTicketItem(
        record,
        record.event.eventCode
      );
      const existingGroup = groupsByBooking.get(record.bookingId);
      if (existingGroup) {
        existingGroup.ownedTickets.push(ownedItem);
        if (record.transferredAt > existingGroup.transferredAt) {
          existingGroup.transferredAt = record.transferredAt;
          existingGroup.sharedBy = record.sharedBy;
          existingGroup.transferStatus = record.transferStatus;
        }
      } else {
        groupsByBooking.set(record.bookingId, {
          bookingId: record.bookingId,
          eventId: record.eventId,
          event: record.event,
          ticketClassId: record.ticketClassId,
          ticketClassName: record.ticketClassName,
          bookedAt: record.bookedAt,
          status: record.status,
          originalOwner: record.originalOwner,
          sharedBy: record.sharedBy,
          transferredAt: record.transferredAt,
          transferStatus: record.transferStatus,
          ownedTickets: [ownedItem],
        });
      }
    }

    const groups = Array.from(groupsByBooking.values());
    for (const group of groups) {
      group.ownedTickets.sort((a, b) => a.seatNumber - b.seatNumber);
    }
    return groups;
  }

  async getIndividualTicketPass(
    ticketId: string,
    requesterId: string
  ): Promise<DownloadableIndividualTicketPass> {
    const record = await this.repository.findOwnedTicketPassById(ticketId);
    if (!record) {
      throw ERRORS.TICKET_NOT_FOUND;
    }

    if (record.currentOwner.id !== requesterId) {
      throw ERRORS.TICKET_OWNERSHIP_REQUIRED;
    }

    if (record.status === 'cancelled') {
      throw ERRORS.TICKET_UNAVAILABLE_FOR_CANCELLED_BOOKING;
    }

    const { qrPayload, qrCodeDataUrl } =
      await this.ticketQrService.generateIndividualTicketQrBundle({
        ticketId: record.ticketId,
        bookingId: record.bookingId,
        eventId: record.eventId,
        eventCode: record.eventCode,
        ticketClassId: record.ticketClassId,
        ticketClassName: record.ticketClassName,
        seatNumber: record.seatNumber,
        qrVersion: record.qrVersion,
      });

    return {
      ticketId: record.ticketId,
      bookingId: record.bookingId,
      seatNumber: record.seatNumber,
      qrVersion: record.qrVersion,
      eventId: record.eventId,
      eventCode: record.eventCode,
      eventName: record.eventName,
      venue: record.venue,
      category: record.category,
      eventStart: record.eventStart,
      googleMapsUrl: record.googleMapsUrl,
      bookedAt: record.bookedAt,
      status: record.status,
      checkInStatus: record.checkInStatus,
      ticketClassId: record.ticketClassId,
      ticketClassName: record.ticketClassName,
      unitPrice: record.unitPrice,
      currency: DEFAULT_CURRENCY,
      originalOwner: record.originalOwner,
      currentOwner: record.currentOwner,
      sharedBy: record.sharedBy,
      qrPayload,
      qrCodeDataUrl,
    };
  }
}
