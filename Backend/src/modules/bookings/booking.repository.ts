import { Booking, Event, Prisma, PrismaClient } from '@prisma/client';
import defaultPrisma from '../../config/database';
import { ERRORS } from '../../errors';
import {
  BookingStatus,
  BookingWithEventEntity,
  CreateBookingAtomicInput,
} from './booking.types';

export interface IBookingRepository {
  createBookingAtomic(
    input: CreateBookingAtomicInput
  ): Promise<BookingWithEventEntity>;
  findByUserId(userId: string): Promise<BookingWithEventEntity[]>;
}

interface LockedEventRow {
  id: string;
  event_start: Date;
  ticket_price: Prisma.Decimal | string | number;
  available_seats: number;
}

function mapPrismaBookingWithEvent(
  booking: Booking,
  event: Event
): BookingWithEventEntity {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    totalPrice: Number(booking.totalPrice),
    status: booking.status as BookingStatus,
    bookedAt: booking.bookedAt,
    updatedAt: booking.updatedAt,
    event: {
      id: event.id,
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      eventStart: event.eventStart,
      ticketPrice: Number(event.ticketPrice),
      availableSeats: event.availableSeats,
    },
  };
}

export class PrismaBookingRepository implements IBookingRepository {
  constructor(private readonly prisma: PrismaClient = defaultPrisma) {}

  async createBookingAtomic(
    input: CreateBookingAtomicInput
  ): Promise<BookingWithEventEntity> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          // Lock the target event row so concurrent booking transactions serialize
          // and evaluate seat availability against the latest committed state.
          const lockedEvents = await tx.$queryRaw<LockedEventRow[]>`
            SELECT id, event_start, ticket_price, available_seats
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

          const availableSeats = Number(lockedEvent.available_seats);
          if (availableSeats === 0) {
            throw ERRORS.EVENT_SOLD_OUT;
          }

          if (availableSeats < input.tickets) {
            throw ERRORS.INSUFFICIENT_SEATS;
          }

          const unitPrice = new Prisma.Decimal(
            lockedEvent.ticket_price.toString()
          );
          const totalPrice = unitPrice.mul(input.tickets);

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
              tickets: input.tickets,
              totalPrice,
              status: 'confirmed',
              bookedAt: input.now,
            },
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
}
