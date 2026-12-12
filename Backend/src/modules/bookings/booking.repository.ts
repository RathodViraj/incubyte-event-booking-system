import { Booking, Event, Prisma, PrismaClient } from '@prisma/client';
import defaultPrisma from '../../config/database';
import { ERRORS } from '../../errors';
import { DEFAULT_CURRENCY, PricingService } from '../pricing/pricing.service';
import {
  BookingStatus,
  BookingWithEventEntity,
  CancelBookingAtomicInput,
  CheckInStatus,
  CreateBookingAtomicInput,
} from './booking.types';

export interface IBookingRepository {
  createBookingAtomic(
    input: CreateBookingAtomicInput
  ): Promise<BookingWithEventEntity>;
  cancelBookingAtomic(
    input: CancelBookingAtomicInput
  ): Promise<BookingWithEventEntity>;
  findByUserId(userId: string): Promise<BookingWithEventEntity[]>;
  findByIdWithEvent(bookingId: string): Promise<BookingWithEventEntity | null>;
}

interface LockedEventRow {
  id: string;
  event_start: Date;
  gst_rate: Prisma.Decimal | string | number;
  ticket_price: Prisma.Decimal | string | number;
  available_seats: number;
}

interface LockedTicketClassRow {
  id: string;
  name: string;
  price: Prisma.Decimal | string | number;
  available_seats: number;
}

interface LockedBookingRow {
  id: string;
  user_id: string;
  event_id: string;
  ticket_class_id: string | null;
  tickets: number;
  status: string;
  check_in_status: string;
}

interface LockedEventStartRow {
  id: string;
  event_start: Date;
}

function mapPrismaBookingWithEvent(
  booking: Booking,
  event: Event
): BookingWithEventEntity {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    ticketClassId: booking.ticketClassId,
    ticketClassName: booking.ticketClassName,
    tickets: booking.tickets,
    unitPrice: Number(booking.unitPrice),
    baseAmount: Number(booking.baseAmount),
    gstRate: Number(booking.gstRate),
    gstAmount: Number(booking.gstAmount),
    totalPrice: Number(booking.totalPrice),
    currency: DEFAULT_CURRENCY,
    status: booking.status as BookingStatus,
    checkInStatus: (booking.checkInStatus ?? 'not_checked_in') as CheckInStatus,
    checkedInAt: booking.checkedInAt ?? null,
    checkedInBy: booking.checkedInBy ?? null,
    bookedAt: booking.bookedAt,
    updatedAt: booking.updatedAt,
    event: {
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
    },
  };
}

export class PrismaBookingRepository implements IBookingRepository {
  constructor(
    private readonly prisma: PrismaClient = defaultPrisma,
    private readonly pricingService: PricingService = new PricingService()
  ) {}

  async createBookingAtomic(
    input: CreateBookingAtomicInput
  ): Promise<BookingWithEventEntity> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          // Lock the target event row so concurrent booking transactions serialize
          // and evaluate seat availability against the latest committed state.
          const lockedEvents = await tx.$queryRaw<LockedEventRow[]>`
            SELECT id, event_start, gst_rate, ticket_price, available_seats
            FROM events
            WHERE id = ${input.eventId}::uuid
            FOR UPDATE
          `;

          const lockedEvent = lockedEvents[0];
          if (!lockedEvent) {
            throw ERRORS.EVENT_NOT_FOUND;
          }

          if (
            new Date(lockedEvent.event_start).getTime() <= input.now.getTime()
          ) {
            throw ERRORS.EVENT_ALREADY_STARTED;
          }

          const lockedClasses = await tx.$queryRaw<LockedTicketClassRow[]>`
            SELECT id, name, price, available_seats
            FROM ticket_classes
            WHERE event_id = ${input.eventId}::uuid
            ORDER BY price ASC, created_at ASC
            FOR UPDATE
          `;

          let selectedClass: LockedTicketClassRow | null = null;
          if (input.ticketClassId !== undefined) {
            selectedClass =
              lockedClasses.find((tc) => tc.id === input.ticketClassId) ?? null;
            if (!selectedClass) {
              throw ERRORS.TICKET_CLASS_NOT_FOUND;
            }
          } else if (lockedClasses.length === 1) {
            selectedClass = lockedClasses[0];
          } else if (lockedClasses.length > 1) {
            throw ERRORS.TICKET_CLASS_REQUIRED;
          }

          const availableSeats = selectedClass
            ? Number(selectedClass.available_seats)
            : Number(lockedEvent.available_seats);

          if (availableSeats === 0) {
            throw ERRORS.EVENT_SOLD_OUT;
          }

          if (availableSeats < input.tickets) {
            throw ERRORS.INSUFFICIENT_SEATS;
          }

          const unitPriceRaw = selectedClass
            ? selectedClass.price
            : lockedEvent.ticket_price;
          const pricing = this.pricingService.calculateDecimals({
            unitPrice: unitPriceRaw,
            tickets: input.tickets,
            gstRate: lockedEvent.gst_rate,
          });

          if (selectedClass) {
            await tx.ticketClass.update({
              where: { id: selectedClass.id },
              data: {
                availableSeats: {
                  decrement: input.tickets,
                },
              },
            });
          }

          const updatedEvent = await tx.event.update({
            where: { id: input.eventId },
            data: {
              availableSeats: {
                decrement: input.tickets,
              },
            },
          });

          const createdBooking = await tx.booking.create({
            data: {
              userId: input.userId,
              eventId: input.eventId,
              ticketClassId: selectedClass ? selectedClass.id : null,
              ticketClassName: selectedClass ? selectedClass.name : 'General',
              tickets: input.tickets,
              unitPrice: pricing.unitPrice,
              baseAmount: pricing.baseAmount,
              gstRate: pricing.gstRate,
              gstAmount: pricing.gstAmount,
              totalPrice: pricing.totalPrice,
              currency: DEFAULT_CURRENCY,
              status: 'confirmed',
              bookedAt: input.now,
            },
          });

          await tx.ticket.createMany({
            data: Array.from({ length: input.tickets }, (_, idx) => ({
              bookingId: createdBooking.id,
              eventId: input.eventId,
              originalOwnerId: input.userId,
              currentOwnerId: input.userId,
              seatNumber: idx + 1,
              qrVersion: 1,
              status: 'confirmed',
              checkInStatus: 'not_checked_in',
            })),
          });

          return mapPrismaBookingWithEvent(createdBooking, updatedEvent);
        },
        {
          maxWait: 10000,
          timeout: 15000,
        }
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw ERRORS.USER_NOT_FOUND;
      }
      throw error;
    }
  }

  async findByUserId(userId: string): Promise<BookingWithEventEntity[]> {
    const records = await this.prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: [{ bookedAt: 'desc' }],
    });

    return records.map((record) =>
      mapPrismaBookingWithEvent(record, record.event)
    );
  }

  async findByIdWithEvent(
    bookingId: string
  ): Promise<BookingWithEventEntity | null> {
    const record = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { event: true },
    });

    if (!record) {
      return null;
    }

    return mapPrismaBookingWithEvent(record, record.event);
  }

  async cancelBookingAtomic(
    input: CancelBookingAtomicInput
  ): Promise<BookingWithEventEntity> {
    return this.prisma.$transaction(
      async (tx) => {
        // Lock the booking row first so concurrent cancellations serialize
        // and cannot restore seats more than once.
        const lockedBookings = await tx.$queryRaw<LockedBookingRow[]>`
          SELECT id, user_id, event_id, ticket_class_id, tickets, status, check_in_status
          FROM bookings
          WHERE id = ${input.bookingId}::uuid
          FOR UPDATE
        `;

        const lockedBooking = lockedBookings[0];
        if (!lockedBooking) {
          throw ERRORS.BOOKING_NOT_FOUND;
        }

        if (lockedBooking.user_id !== input.userId) {
          throw ERRORS.BOOKING_OWNERSHIP_REQUIRED;
        }

        if (lockedBooking.status === 'cancelled') {
          throw ERRORS.BOOKING_ALREADY_CANCELLED;
        }

        if (lockedBooking.check_in_status === 'checked_in') {
          throw ERRORS.CANNOT_CANCEL_CHECKED_IN_BOOKING;
        }

        const bookingTickets = await tx.ticket.findMany({
          where: { bookingId: input.bookingId },
          select: {
            originalOwnerId: true,
            currentOwnerId: true,
            checkInStatus: true,
          },
        });

        if (
          bookingTickets.some((t) => t.currentOwnerId !== t.originalOwnerId)
        ) {
          throw ERRORS.CANNOT_CANCEL_SPLIT_BOOKING;
        }

        if (bookingTickets.some((t) => t.checkInStatus === 'checked_in')) {
          throw ERRORS.CANNOT_CANCEL_CHECKED_IN_BOOKING;
        }

        const lockedEvents = await tx.$queryRaw<LockedEventStartRow[]>`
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
          throw ERRORS.CANCELLATION_WINDOW_CLOSED;
        }

        const transition = await tx.booking.updateMany({
          where: {
            id: input.bookingId,
            userId: input.userId,
            status: 'confirmed',
            checkInStatus: 'not_checked_in',
          },
          data: {
            status: 'cancelled',
          },
        });

        if (transition.count !== 1) {
          throw ERRORS.BOOKING_ALREADY_CANCELLED;
        }

        await tx.ticket.updateMany({
          where: { bookingId: input.bookingId },
          data: { status: 'cancelled' },
        });

        const ticketsToRestore = Number(lockedBooking.tickets);

        if (lockedBooking.ticket_class_id !== null) {
          await tx.ticketClass.update({
            where: { id: lockedBooking.ticket_class_id },
            data: {
              availableSeats: {
                increment: ticketsToRestore,
              },
            },
          });
        }

        const updatedEvent = await tx.event.update({
          where: { id: lockedBooking.event_id },
          data: {
            availableSeats: {
              increment: ticketsToRestore,
            },
          },
        });

        const updatedBooking = await tx.booking.findUniqueOrThrow({
          where: { id: input.bookingId },
        });

        return mapPrismaBookingWithEvent(updatedBooking, updatedEvent);
      },
      {
        maxWait: 10000,
        timeout: 15000,
      }
    );
  }
}
