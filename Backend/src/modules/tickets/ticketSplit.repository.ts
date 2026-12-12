import { Prisma, PrismaClient } from '@prisma/client';
import defaultPrisma from '../../config/database';
import { ERRORS } from '../../errors';
import {
  BookingEventSummary,
  BookingStatus,
  CheckInStatus,
} from '../bookings/booking.types';
import { DEFAULT_CURRENCY } from '../pricing/pricing.service';
import {
  BookingSharedTransferSummary,
  RawOwnedTicketRecord,
  RawReceivedTicketRecord,
  RecentRecipientSuggestion,
  RecipientSuggestion,
  SplitTicketsAtomicInput,
  SplitTicketsResult,
  TicketTransferRecord,
  TicketTransferStatus,
} from './ticketSplit.types';

export interface RawIndividualTicketPassRecord {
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
  originalOwner: RecipientSuggestion;
  currentOwner: RecipientSuggestion;
  sharedBy: RecipientSuggestion | null;
}

export interface ITicketSplitRepository {
  splitTicketsAtomic(
    input: SplitTicketsAtomicInput
  ): Promise<SplitTicketsResult>;
  searchRecipients(
    query: string,
    excludeUserId: string,
    limit: number
  ): Promise<RecipientSuggestion[]>;
  findRecentRecipients(
    senderId: string,
    limit: number
  ): Promise<RecentRecipientSuggestion[]>;
  findSentTransfers(senderId: string): Promise<TicketTransferRecord[]>;
  findReceivedTransfers(recipientId: string): Promise<TicketTransferRecord[]>;
  findOwnedTicketsByBookingIds(
    userId: string,
    bookingIds: string[]
  ): Promise<Map<string, RawOwnedTicketRecord[]>>;
  findTransfersByBookingIds(
    bookingIds: string[]
  ): Promise<Map<string, BookingSharedTransferSummary[]>>;
  findReceivedTicketsForUser(
    userId: string
  ): Promise<RawReceivedTicketRecord[]>;
  findOwnedTicketPassById(
    ticketId: string
  ): Promise<RawIndividualTicketPassRecord | null>;
}

interface LockedBookingForSplit {
  id: string;
  user_id: string;
  event_id: string;
  ticket_class_id: string | null;
  ticket_class_name: string;
  status: string;
}

interface LockedEventStartForSplit {
  id: string;
  event_start: Date;
}

interface LockedTicketForSplit {
  id: string;
  booking_id: string;
  event_id: string;
  original_owner_id: string;
  current_owner_id: string;
  seat_number: number;
  qr_version: number;
  status: string;
  check_in_status: string;
}

function mapEventSummary(event: {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventStart: Date;
  googleMapsUrl: string | null;
  gstRate: Prisma.Decimal | number | string;
  ticketPrice: Prisma.Decimal | number | string;
  availableSeats: number;
}): BookingEventSummary {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    eventStart: event.eventStart,
    googleMapsUrl: event.googleMapsUrl,
    gstRate: Number(event.gstRate),
    currency: DEFAULT_CURRENCY,
    ticketPrice: Number(event.ticketPrice),
    availableSeats: event.availableSeats,
  };
}

function mapTransferRecord(record: {
  id: string;
  bookingId: string;
  eventId: string;
  ticketCount: number;
  status: string;
  transferredAt: Date;
  event: Parameters<typeof mapEventSummary>[0];
  booking: {
    ticketClassName: string;
    user: RecipientSuggestion;
  };
  sender: RecipientSuggestion;
  recipient: RecipientSuggestion;
  items: Array<{
    ticket: {
      id: string;
      seatNumber: number;
    };
  }>;
}): TicketTransferRecord {
  return {
    id: record.id,
    bookingId: record.bookingId,
    eventId: record.eventId,
    event: mapEventSummary(record.event),
    ticketClassName: record.booking.ticketClassName,
    ticketCount: record.ticketCount,
    status: record.status as TicketTransferStatus,
    transferredAt: record.transferredAt,
    sender: record.sender,
    recipient: record.recipient,
    originalOwner: record.booking.user,
    tickets: record.items
      .map((item) => ({
        ticketId: item.ticket.id,
        seatNumber: item.ticket.seatNumber,
      }))
      .sort((a, b) => a.seatNumber - b.seatNumber),
  };
}

const TRANSFER_INCLUDE = {
  event: true,
  booking: {
    select: {
      ticketClassName: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  },
  sender: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
  recipient: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
  items: {
    include: {
      ticket: {
        select: {
          id: true,
          seatNumber: true,
        },
      },
    },
  },
} as const;

export class PrismaTicketSplitRepository implements ITicketSplitRepository {
  constructor(private readonly prisma: PrismaClient = defaultPrisma) {}

  async splitTicketsAtomic(
    input: SplitTicketsAtomicInput
  ): Promise<SplitTicketsResult> {
    return this.prisma.$transaction(
      async (tx) => {
        const recipient = await tx.user.findFirst({
          where: {
            email: {
              equals: input.recipientEmail.trim().toLowerCase(),
              mode: 'insensitive',
            },
          },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        });

        if (!recipient) {
          throw ERRORS.RECIPIENT_NOT_FOUND;
        }
        if (recipient.id === input.senderId) {
          throw ERRORS.SELF_SHARE_NOT_ALLOWED;
        }
        if (recipient.role !== 'user') {
          throw ERRORS.INVALID_RECIPIENT_ROLE;
        }

        const lockedBookings = await tx.$queryRaw<LockedBookingForSplit[]>`
          SELECT id, user_id, event_id, ticket_class_id, ticket_class_name, status
          FROM bookings
          WHERE id = ${input.bookingId}::uuid
          FOR UPDATE
        `;

        const lockedBooking = lockedBookings[0];
        if (!lockedBooking) {
          throw ERRORS.BOOKING_NOT_FOUND;
        }

        if (lockedBooking.status === 'cancelled') {
          throw ERRORS.TICKET_INELIGIBLE_FOR_SPLIT;
        }

        const lockedEvents = await tx.$queryRaw<LockedEventStartForSplit[]>`
          SELECT id, event_start
          FROM events
          WHERE id = ${lockedBooking.event_id}::uuid
          FOR UPDATE
        `;

        const lockedEvent = lockedEvents[0];
        if (!lockedEvent) {
          throw ERRORS.EVENT_NOT_FOUND;
        }

        if (
          new Date(lockedEvent.event_start).getTime() <= input.now.getTime()
        ) {
          throw ERRORS.TICKET_INELIGIBLE_FOR_SPLIT;
        }

        const uuidList = Prisma.join(
          input.ticketIds.map((id) => Prisma.sql`${id}::uuid`)
        );

        const lockedTickets = await tx.$queryRaw<LockedTicketForSplit[]>`
          SELECT id, booking_id, event_id, original_owner_id, current_owner_id, seat_number, qr_version, status, check_in_status
          FROM tickets
          WHERE id IN (${uuidList})
          ORDER BY seat_number ASC
          FOR UPDATE
        `;

        if (lockedTickets.length !== input.ticketIds.length) {
          throw ERRORS.TICKET_NOT_FOUND;
        }

        for (const ticket of lockedTickets) {
          if (ticket.booking_id !== input.bookingId) {
            throw ERRORS.INVALID_SPLIT_SELECTION;
          }
          if (ticket.current_owner_id !== input.senderId) {
            throw ERRORS.TICKET_OWNERSHIP_REQUIRED;
          }
          if (
            ticket.status !== 'confirmed' ||
            ticket.check_in_status !== 'not_checked_in'
          ) {
            throw ERRORS.TICKET_INELIGIBLE_FOR_SPLIT;
          }
        }

        for (const ticket of lockedTickets) {
          const currentVersion = Number(ticket.qr_version);
          const updated = await tx.ticket.updateMany({
            where: {
              id: ticket.id,
              currentOwnerId: input.senderId,
              qrVersion: currentVersion,
              status: 'confirmed',
              checkInStatus: 'not_checked_in',
            },
            data: {
              currentOwnerId: recipient.id,
              qrVersion: currentVersion + 1,
            },
          });

          if (updated.count !== 1) {
            throw ERRORS.TICKET_OWNERSHIP_REQUIRED;
          }
        }

        const createdTransfer = await tx.ticketTransfer.create({
          data: {
            bookingId: input.bookingId,
            eventId: lockedBooking.event_id,
            senderId: input.senderId,
            recipientId: recipient.id,
            ticketCount: lockedTickets.length,
            status: 'accepted',
            transferredAt: input.now,
            respondedAt: input.now,
            items: {
              create: lockedTickets.map((ticket) => ({
                ticketId: ticket.id,
                previousQrVersion: Number(ticket.qr_version),
                newQrVersion: Number(ticket.qr_version) + 1,
              })),
            },
          },
          include: TRANSFER_INCLUDE,
        });

        const remainingOwnedCount = await tx.ticket.count({
          where: {
            bookingId: input.bookingId,
            currentOwnerId: input.senderId,
          },
        });

        return {
          transfer: mapTransferRecord(createdTransfer),
          remainingOwnedCount,
        };
      },
      {
        maxWait: 10000,
        timeout: 15000,
      }
    );
  }

  async searchRecipients(
    query: string,
    excludeUserId: string,
    limit: number
  ): Promise<RecipientSuggestion[]> {
    return this.prisma.user.findMany({
      where: {
        role: 'user',
        id: { not: excludeUserId },
        email: {
          contains: query.trim(),
          mode: 'insensitive',
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
      },
      orderBy: [{ email: 'asc' }],
      take: limit,
    });
  }

  async findRecentRecipients(
    senderId: string,
    limit: number
  ): Promise<RecentRecipientSuggestion[]> {
    const transfers = await this.prisma.ticketTransfer.findMany({
      where: {
        senderId,
        recipientId: { not: senderId },
        status: 'accepted',
      },
      include: {
        recipient: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: [{ transferredAt: 'desc' }],
      take: 30,
    });

    const unique: RecentRecipientSuggestion[] = [];
    const seenIds = new Set<string>();
    for (const transfer of transfers) {
      if (seenIds.has(transfer.recipientId)) {
        continue;
      }
      seenIds.add(transfer.recipientId);
      unique.push({
        id: transfer.recipient.id,
        name: transfer.recipient.name,
        email: transfer.recipient.email,
        lastSharedAt: transfer.transferredAt,
      });
      if (unique.length >= limit) {
        break;
      }
    }

    return unique;
  }

  async findSentTransfers(senderId: string): Promise<TicketTransferRecord[]> {
    const records = await this.prisma.ticketTransfer.findMany({
      where: { senderId },
      include: TRANSFER_INCLUDE,
      orderBy: [{ transferredAt: 'desc' }],
    });

    return records.map(mapTransferRecord);
  }

  async findReceivedTransfers(
    recipientId: string
  ): Promise<TicketTransferRecord[]> {
    const records = await this.prisma.ticketTransfer.findMany({
      where: { recipientId },
      include: TRANSFER_INCLUDE,
      orderBy: [{ transferredAt: 'desc' }],
    });

    return records.map(mapTransferRecord);
  }

  async findOwnedTicketsByBookingIds(
    userId: string,
    bookingIds: string[]
  ): Promise<Map<string, RawOwnedTicketRecord[]>> {
    const grouped = new Map<string, RawOwnedTicketRecord[]>();
    if (bookingIds.length === 0) {
      return grouped;
    }

    const tickets = await this.prisma.ticket.findMany({
      where: {
        bookingId: { in: bookingIds },
        currentOwnerId: userId,
      },
      include: {
        event: {
          select: {
            eventCode: true,
          },
        },
        booking: {
          select: {
            ticketClassId: true,
            ticketClassName: true,
          },
        },
      },
      orderBy: [{ seatNumber: 'asc' }],
    });

    for (const ticket of tickets) {
      const list = grouped.get(ticket.bookingId) ?? [];
      list.push({
        id: ticket.id,
        bookingId: ticket.bookingId,
        eventId: ticket.eventId,
        eventCode: ticket.event.eventCode,
        originalOwnerId: ticket.originalOwnerId,
        currentOwnerId: ticket.currentOwnerId,
        seatNumber: ticket.seatNumber,
        qrVersion: ticket.qrVersion,
        status: ticket.status as BookingStatus,
        checkInStatus: ticket.checkInStatus as CheckInStatus,
        checkedInAt: ticket.checkedInAt,
        checkedInBy: ticket.checkedInBy,
        ticketClassId: ticket.booking.ticketClassId,
        ticketClassName: ticket.booking.ticketClassName,
      });
      grouped.set(ticket.bookingId, list);
    }

    return grouped;
  }

  async findTransfersByBookingIds(
    bookingIds: string[]
  ): Promise<Map<string, BookingSharedTransferSummary[]>> {
    const grouped = new Map<string, BookingSharedTransferSummary[]>();
    if (bookingIds.length === 0) {
      return grouped;
    }

    const transfers = await this.prisma.ticketTransfer.findMany({
      where: {
        bookingId: { in: bookingIds },
      },
      include: {
        recipient: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        items: {
          include: {
            ticket: {
              select: {
                seatNumber: true,
              },
            },
          },
        },
      },
      orderBy: [{ transferredAt: 'desc' }],
    });

    for (const transfer of transfers) {
      const list = grouped.get(transfer.bookingId) ?? [];
      list.push({
        id: transfer.id,
        recipient: transfer.recipient,
        ticketCount: transfer.ticketCount,
        status: transfer.status as TicketTransferStatus,
        transferredAt: transfer.transferredAt,
        seatNumbers: transfer.items
          .map((item) => item.ticket.seatNumber)
          .sort((a, b) => a - b),
      });
      grouped.set(transfer.bookingId, list);
    }

    return grouped;
  }

  async findReceivedTicketsForUser(
    userId: string
  ): Promise<RawReceivedTicketRecord[]> {
    const tickets = await this.prisma.ticket.findMany({
      where: {
        currentOwnerId: userId,
        booking: {
          userId: { not: userId },
        },
      },
      include: {
        event: true,
        booking: {
          select: {
            ticketClassId: true,
            ticketClassName: true,
            bookedAt: true,
            status: true,
          },
        },
        originalOwner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        transferItems: {
          include: {
            transfer: {
              include: {
                sender: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                  },
                },
              },
            },
          },
          orderBy: [{ createdAt: 'desc' }],
          take: 1,
        },
      },
      orderBy: [{ createdAt: 'desc' }, { seatNumber: 'asc' }],
    });

    return tickets.map((ticket) => {
      const latestTransfer = ticket.transferItems[0]?.transfer;
      return {
        id: ticket.id,
        bookingId: ticket.bookingId,
        eventId: ticket.eventId,
        originalOwnerId: ticket.originalOwnerId,
        currentOwnerId: ticket.currentOwnerId,
        seatNumber: ticket.seatNumber,
        qrVersion: ticket.qrVersion,
        status: (ticket.booking.status === 'cancelled'
          ? 'cancelled'
          : ticket.status) as BookingStatus,
        checkInStatus: ticket.checkInStatus as CheckInStatus,
        checkedInAt: ticket.checkedInAt,
        checkedInBy: ticket.checkedInBy,
        ticketClassId: ticket.booking.ticketClassId,
        ticketClassName: ticket.booking.ticketClassName,
        bookedAt: ticket.booking.bookedAt,
        event: mapEventSummary(ticket.event),
        originalOwner: ticket.originalOwner,
        sharedBy: latestTransfer?.sender ?? ticket.originalOwner,
        transferredAt: latestTransfer?.transferredAt ?? ticket.updatedAt,
        transferStatus: (latestTransfer?.status ??
          'accepted') as TicketTransferStatus,
      };
    });
  }

  async findOwnedTicketPassById(
    ticketId: string
  ): Promise<RawIndividualTicketPassRecord | null> {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: {
        event: true,
        booking: true,
        originalOwner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        currentOwner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        transferItems: {
          include: {
            transfer: {
              include: {
                sender: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                  },
                },
              },
            },
          },
          orderBy: [{ createdAt: 'desc' }],
          take: 1,
        },
      },
    });

    if (!ticket) {
      return null;
    }

    const latestTransfer = ticket.transferItems[0]?.transfer;
    return {
      ticketId: ticket.id,
      bookingId: ticket.bookingId,
      seatNumber: ticket.seatNumber,
      qrVersion: ticket.qrVersion,
      eventId: ticket.eventId,
      eventCode: ticket.event.eventCode,
      eventName: ticket.event.name,
      venue: ticket.event.venue,
      category: ticket.event.category,
      eventStart: ticket.event.eventStart,
      googleMapsUrl: ticket.event.googleMapsUrl,
      bookedAt: ticket.booking.bookedAt,
      status: (ticket.booking.status === 'cancelled'
        ? 'cancelled'
        : ticket.status) as BookingStatus,
      checkInStatus: ticket.checkInStatus as CheckInStatus,
      ticketClassId: ticket.booking.ticketClassId,
      ticketClassName: ticket.booking.ticketClassName,
      unitPrice: Number(ticket.booking.unitPrice),
      originalOwner: ticket.originalOwner,
      currentOwner: ticket.currentOwner,
      sharedBy: latestTransfer?.sender ?? null,
    };
  }
}
