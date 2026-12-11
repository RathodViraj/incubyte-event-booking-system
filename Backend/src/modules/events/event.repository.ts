import { Prisma, PrismaClient, TicketClass } from '@prisma/client';
import defaultPrisma from '../../config/database';
import { ERRORS } from '../../errors';
import { DEFAULT_CURRENCY } from '../pricing/pricing.service';
import {
  CreateEventData,
  DEFAULT_EVENTS_LIMIT,
  DEFAULT_EVENTS_PAGE,
  EventEntity,
  EventSearchFilters,
  PaginatedEventsResult,
  PaginationParams,
  TicketClassEntity,
  UpdateEventData,
  UpdateTicketClassInput,
} from './event.types';

export interface IEventRepository {
  create(data: CreateEventData): Promise<EventEntity>;
  findById(id: string): Promise<EventEntity | null>;
  findByEventCode(eventCode: string): Promise<EventEntity | null>;
  findUpcoming(
    now: Date,
    pagination?: PaginationParams
  ): Promise<PaginatedEventsResult>;
  searchUpcoming(
    filters: EventSearchFilters,
    now: Date,
    pagination?: PaginationParams
  ): Promise<PaginatedEventsResult>;
  update(id: string, data: UpdateEventData): Promise<EventEntity>;
  delete(id: string): Promise<void>;
  addSeats(
    id: string,
    seats: number,
    ticketClassId?: string
  ): Promise<EventEntity>;
}

type EventWithClasses = Prisma.EventGetPayload<{
  include: { ticketClasses: true };
}>;

function mapTicketClass(record: TicketClass): TicketClassEntity {
  return {
    id: record.id,
    eventId: record.eventId,
    name: record.name,
    price: Number(record.price),
    availableSeats: record.availableSeats,
    currency: DEFAULT_CURRENCY,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function mapPrismaEvent(record: EventWithClasses): EventEntity {
  const sortedClasses = [...record.ticketClasses]
    .sort((a, b) => {
      const priceDiff = Number(a.price) - Number(b.price);
      if (priceDiff !== 0) {
        return priceDiff;
      }
      return a.createdAt.getTime() - b.createdAt.getTime();
    })
    .map(mapTicketClass);

  return {
    id: record.id,
    eventCode: record.eventCode,
    name: record.name,
    venue: record.venue,
    category: record.category,
    eventStart: record.eventStart,
    googleMapsUrl: record.googleMapsUrl,
    gstRate: Number(record.gstRate),
    currency: DEFAULT_CURRENCY,
    ticketPrice: Number(record.ticketPrice),
    availableSeats: record.availableSeats,
    ticketClasses: sortedClasses,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function isKnownPrismaError(
  error: unknown,
  code: string
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
  );
}

const INCLUDE_TICKET_CLASSES = {
  ticketClasses: {
    orderBy: [{ price: 'asc' as const }, { createdAt: 'asc' as const }],
  },
};

export class PrismaEventRepository implements IEventRepository {
  constructor(private readonly prisma: PrismaClient = defaultPrisma) {}

  async create(data: CreateEventData): Promise<EventEntity> {
    const classesToCreate =
      data.ticketClasses && data.ticketClasses.length > 0
        ? data.ticketClasses
        : [
            {
              name: 'General',
              price: data.ticketPrice ?? 0,
              availableSeats: data.availableSeats ?? 0,
            },
          ];

    const summaryPrice = Math.min(...classesToCreate.map((c) => c.price));
    const summarySeats = classesToCreate.reduce(
      (sum, c) => sum + c.availableSeats,
      0
    );

    try {
      const record = await this.prisma.event.create({
        data: {
          eventCode: data.eventCode,
          name: data.name,
          venue: data.venue,
          category: data.category,
          eventStart: data.eventStart,
          googleMapsUrl: data.googleMapsUrl ?? null,
          gstRate: data.gstRate ?? 0,
          currency: DEFAULT_CURRENCY,
          ticketPrice: summaryPrice,
          availableSeats: summarySeats,
          ticketClasses: {
            create: classesToCreate.map((tc) => ({
              name: tc.name,
              price: tc.price,
              availableSeats: tc.availableSeats,
              currency: DEFAULT_CURRENCY,
            })),
          },
        },
        include: INCLUDE_TICKET_CLASSES,
      });
      return mapPrismaEvent(record);
    } catch (error) {
      if (isKnownPrismaError(error, 'P2002')) {
        throw ERRORS.EVENT_CODE_ALREADY_EXISTS;
      }
      throw error;
    }
  }

  async findById(id: string): Promise<EventEntity | null> {
    const record = await this.prisma.event.findUnique({
      where: { id },
      include: INCLUDE_TICKET_CLASSES,
    });
    return record ? mapPrismaEvent(record) : null;
  }

  async findByEventCode(eventCode: string): Promise<EventEntity | null> {
    const record = await this.prisma.event.findUnique({
      where: { eventCode },
      include: INCLUDE_TICKET_CLASSES,
    });
    return record ? mapPrismaEvent(record) : null;
  }

  private async fetchPaginated(
    where: Prisma.EventWhereInput,
    pagination: PaginationParams
  ): Promise<PaginatedEventsResult> {
    const page = pagination.page || DEFAULT_EVENTS_PAGE;
    const limit = pagination.limit || DEFAULT_EVENTS_LIMIT;
    const skip = (page - 1) * limit;

    const [totalItems, records] = await Promise.all([
      this.prisma.event.count({ where }),
      this.prisma.event.findMany({
        where,
        include: INCLUDE_TICKET_CLASSES,
        orderBy: [{ eventStart: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
        skip,
        take: limit,
      }),
    ]);

    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

    return {
      events: records.map(mapPrismaEvent),
      pagination: {
        page,
        limit,
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async findUpcoming(
    now: Date,
    pagination: PaginationParams = {
      page: DEFAULT_EVENTS_PAGE,
      limit: DEFAULT_EVENTS_LIMIT,
    }
  ): Promise<PaginatedEventsResult> {
    return this.fetchPaginated({ eventStart: { gt: now } }, pagination);
  }

  async searchUpcoming(
    filters: EventSearchFilters,
    now: Date,
    pagination: PaginationParams = {
      page: DEFAULT_EVENTS_PAGE,
      limit: DEFAULT_EVENTS_LIMIT,
    }
  ): Promise<PaginatedEventsResult> {
    const eventStartFilter: Prisma.DateTimeFilter = { gt: now };
    if (filters.startDate !== undefined && filters.startDate > now) {
      eventStartFilter.gte = filters.startDate;
    }
    if (filters.endDate !== undefined) {
      eventStartFilter.lte = filters.endDate;
    }

    const ticketPriceFilter: Prisma.DecimalFilter = {};
    if (filters.minPrice !== undefined) {
      ticketPriceFilter.gte = filters.minPrice;
    }
    if (filters.maxPrice !== undefined) {
      ticketPriceFilter.lte = filters.maxPrice;
    }

    const where: Prisma.EventWhereInput = {
      eventStart: eventStartFilter,
      ...(filters.name !== undefined
        ? { name: { contains: filters.name, mode: 'insensitive' } }
        : {}),
      ...(filters.venue !== undefined
        ? { venue: { contains: filters.venue, mode: 'insensitive' } }
        : {}),
      ...(filters.category !== undefined
        ? { category: { contains: filters.category, mode: 'insensitive' } }
        : {}),
      ...(filters.minPrice !== undefined || filters.maxPrice !== undefined
        ? { ticketPrice: ticketPriceFilter }
        : {}),
    };

    return this.fetchPaginated(where, pagination);
  }

  private async syncTicketClassesInTx(
    tx: Prisma.TransactionClient,
    eventId: string,
    incomingClasses: UpdateTicketClassInput[]
  ): Promise<{ summaryPrice: number; summarySeats: number }> {
    const existingClasses = await tx.ticketClass.findMany({
      where: { eventId },
    });
    const existingIds = new Set(existingClasses.map((tc) => tc.id));

    for (const tc of incomingClasses) {
      if (tc.id !== undefined && !existingIds.has(tc.id)) {
        throw ERRORS.TICKET_CLASS_NOT_FOUND;
      }
    }

    const retainedIds = new Set(
      incomingClasses
        .map((tc) => tc.id)
        .filter((id): id is string => id !== undefined)
    );
    const idsToDelete = existingClasses
      .map((tc) => tc.id)
      .filter((id) => !retainedIds.has(id));

    if (idsToDelete.length > 0) {
      try {
        await tx.ticketClass.deleteMany({
          where: { id: { in: idsToDelete }, eventId },
        });
      } catch (error) {
        if (isKnownPrismaError(error, 'P2003')) {
          throw ERRORS.TICKET_CLASS_HAS_BOOKINGS;
        }
        throw error;
      }
    }

    // Rename retained classes temporarily first to avoid transient unique-name collisions on swap
    const retainedClasses = incomingClasses.filter(
      (tc): tc is UpdateTicketClassInput & { id: string } => tc.id !== undefined
    );
    if (retainedClasses.length > 1) {
      for (const tc of retainedClasses) {
        await tx.ticketClass.update({
          where: { id: tc.id },
          data: { name: `__tmp_${tc.id}` },
        });
      }
    }

    for (const tc of incomingClasses) {
      if (tc.id !== undefined) {
        await tx.ticketClass.update({
          where: { id: tc.id },
          data: {
            name: tc.name,
            price: tc.price,
            availableSeats: tc.availableSeats,
          },
        });
      } else {
        await tx.ticketClass.create({
          data: {
            eventId,
            name: tc.name,
            price: tc.price,
            availableSeats: tc.availableSeats,
            currency: DEFAULT_CURRENCY,
          },
        });
      }
    }

    return {
      summaryPrice: Math.min(...incomingClasses.map((c) => c.price)),
      summarySeats: incomingClasses.reduce(
        (sum, c) => sum + c.availableSeats,
        0
      ),
    };
  }

  async update(id: string, data: UpdateEventData): Promise<EventEntity> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        let derivedPrice = data.ticketPrice;
        let derivedSeats = data.availableSeats;

        if (data.ticketClasses !== undefined) {
          const summary = await this.syncTicketClassesInTx(
            tx,
            id,
            data.ticketClasses
          );
          derivedPrice = summary.summaryPrice;
          derivedSeats = summary.summarySeats;
        } else if (
          data.ticketPrice !== undefined ||
          data.availableSeats !== undefined
        ) {
          const classes = await tx.ticketClass.findMany({
            where: { eventId: id },
          });
          if (classes.length === 1) {
            await tx.ticketClass.update({
              where: { id: classes[0].id },
              data: {
                ...(data.ticketPrice !== undefined
                  ? { price: data.ticketPrice }
                  : {}),
                ...(data.availableSeats !== undefined
                  ? { availableSeats: data.availableSeats }
                  : {}),
              },
            });
          }
        }

        const record = await tx.event.update({
          where: { id },
          data: {
            ...(data.eventCode !== undefined
              ? { eventCode: data.eventCode }
              : {}),
            ...(data.name !== undefined ? { name: data.name } : {}),
            ...(data.venue !== undefined ? { venue: data.venue } : {}),
            ...(data.category !== undefined ? { category: data.category } : {}),
            ...(data.eventStart !== undefined
              ? { eventStart: data.eventStart }
              : {}),
            ...(data.googleMapsUrl !== undefined
              ? { googleMapsUrl: data.googleMapsUrl }
              : {}),
            ...(data.gstRate !== undefined ? { gstRate: data.gstRate } : {}),
            ...(derivedPrice !== undefined
              ? { ticketPrice: derivedPrice }
              : {}),
            ...(derivedSeats !== undefined
              ? { availableSeats: derivedSeats }
              : {}),
          },
          include: INCLUDE_TICKET_CLASSES,
        });

        return mapPrismaEvent(record);
      });
    } catch (error) {
      if (isKnownPrismaError(error, 'P2002')) {
        throw ERRORS.EVENT_CODE_ALREADY_EXISTS;
      }
      if (isKnownPrismaError(error, 'P2025')) {
        throw ERRORS.EVENT_NOT_FOUND;
      }
      throw error;
    }
  }

  async delete(id: string): Promise<void> {
    try {
      await this.prisma.event.delete({
        where: { id },
      });
    } catch (error) {
      if (isKnownPrismaError(error, 'P2003')) {
        throw ERRORS.EVENT_HAS_BOOKINGS;
      }
      if (isKnownPrismaError(error, 'P2025')) {
        throw ERRORS.EVENT_NOT_FOUND;
      }
      throw error;
    }
  }

  async addSeats(
    id: string,
    seats: number,
    ticketClassId?: string
  ): Promise<EventEntity> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.event.findUnique({
          where: { id },
          include: INCLUDE_TICKET_CLASSES,
        });
        if (!existing) {
          throw ERRORS.EVENT_NOT_FOUND;
        }

        if (ticketClassId !== undefined) {
          const targetClass = existing.ticketClasses.find(
            (tc) => tc.id === ticketClassId
          );
          if (!targetClass) {
            throw ERRORS.TICKET_CLASS_NOT_FOUND;
          }
          await tx.ticketClass.update({
            where: { id: ticketClassId },
            data: { availableSeats: { increment: seats } },
          });
        } else if (existing.ticketClasses.length > 0) {
          await tx.ticketClass.update({
            where: { id: existing.ticketClasses[0].id },
            data: { availableSeats: { increment: seats } },
          });
        }

        const updated = await tx.event.update({
          where: { id },
          data: {
            availableSeats: {
              increment: seats,
            },
          },
          include: INCLUDE_TICKET_CLASSES,
        });
        return mapPrismaEvent(updated);
      });
    } catch (error) {
      if (isKnownPrismaError(error, 'P2025')) {
        throw ERRORS.EVENT_NOT_FOUND;
      }
      throw error;
    }
  }
}
