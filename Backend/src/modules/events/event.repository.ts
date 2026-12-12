import { Prisma, PrismaClient, TicketClass } from '@prisma/client';
import defaultPrisma from '../../config/database';
import { ERRORS } from '../../errors';
import { DEFAULT_CURRENCY } from '../pricing/pricing.service';
import {
  calculateBookingPercentage,
  CreateEventData,
  DEFAULT_EVENTS_LIMIT,
  DEFAULT_EVENTS_PAGE,
  EventEntity,
  EventQueryOptions,
  EventSearchFilters,
  getHypeIntervalCutoff,
  HypeEventResult,
  HypeInterval,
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
    pagination?: PaginationParams,
    options?: EventQueryOptions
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
  hypeEvent(eventId: string, userId: string): Promise<HypeEventResult>;
  findHypedByUser(userId: string): Promise<EventEntity[]>;
  findHypedEventIdsByUser?(
    userId: string,
    eventIds: string[]
  ): Promise<Set<string>>;
}

type EventWithClasses = Prisma.EventGetPayload<{
  include: { ticketClasses: true };
}>;

interface EventAggregateStats {
  hypeCount: number;
  intervalHypeCount?: number;
  bookedTickets: number;
}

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

function mapPrismaEvent(
  record: EventWithClasses,
  stats: EventAggregateStats = { hypeCount: 0, bookedTickets: 0 }
): EventEntity {
  const sortedClasses = [...record.ticketClasses]
    .sort((a, b) => {
      const priceDiff = Number(a.price) - Number(b.price);
      if (priceDiff !== 0) {
        return priceDiff;
      }
      return a.createdAt.getTime() - b.createdAt.getTime();
    })
    .map(mapTicketClass);

  const availableAcrossClasses =
    sortedClasses.length > 0
      ? sortedClasses.reduce((sum, tc) => sum + tc.availableSeats, 0)
      : record.availableSeats;
  const bookedTickets = stats.bookedTickets;
  const totalCapacity = availableAcrossClasses + bookedTickets;
  const bookingPercentage = calculateBookingPercentage(
    bookedTickets,
    totalCapacity
  );

  return {
    id: record.id,
    eventCode: record.eventCode,
    name: record.name,
    venue: record.venue,
    category: record.category,
    description: record.description ?? null,
    eventStart: record.eventStart,
    googleMapsUrl: record.googleMapsUrl,
    gstRate: Number(record.gstRate),
    currency: DEFAULT_CURRENCY,
    ticketPrice: Number(record.ticketPrice),
    availableSeats: record.availableSeats,
    ticketClasses: sortedClasses,
    hypeCount: stats.hypeCount,
    ...(stats.intervalHypeCount !== undefined
      ? { intervalHypeCount: stats.intervalHypeCount }
      : {}),
    bookedTickets,
    totalCapacity,
    bookingPercentage,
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

  private async enrichEvents(
    records: EventWithClasses[],
    hypeInterval?: HypeInterval,
    now: Date = new Date()
  ): Promise<EventEntity[]> {
    if (records.length === 0) {
      return [];
    }

    const eventIds = records.map((r) => r.id);
    const cutoff = hypeInterval
      ? getHypeIntervalCutoff(hypeInterval, now)
      : null;

    const [totalHypes, bookedSums, intervalHypes] = await Promise.all([
      this.prisma.eventHype.groupBy({
        by: ['eventId'],
        where: { eventId: { in: eventIds } },
        _count: { _all: true },
      }),
      this.prisma.booking.groupBy({
        by: ['eventId'],
        where: { eventId: { in: eventIds }, status: 'confirmed' },
        _sum: { tickets: true },
      }),
      cutoff
        ? this.prisma.eventHype.groupBy({
            by: ['eventId'],
            where: {
              eventId: { in: eventIds },
              createdAt: { gte: cutoff },
            },
            _count: { _all: true },
          })
        : Promise.resolve(null),
    ]);

    const totalHypeMap = new Map<string, number>();
    for (const row of totalHypes) {
      totalHypeMap.set(row.eventId, row._count._all);
    }

    const bookedMap = new Map<string, number>();
    for (const row of bookedSums) {
      bookedMap.set(row.eventId, row._sum.tickets ?? 0);
    }

    const intervalHypeMap = intervalHypes ? new Map<string, number>() : null;
    if (intervalHypes && intervalHypeMap) {
      for (const row of intervalHypes) {
        intervalHypeMap.set(row.eventId, row._count._all);
      }
    }

    return records.map((record) =>
      mapPrismaEvent(record, {
        hypeCount: totalHypeMap.get(record.id) ?? 0,
        bookedTickets: bookedMap.get(record.id) ?? 0,
        ...(intervalHypeMap
          ? { intervalHypeCount: intervalHypeMap.get(record.id) ?? 0 }
          : {}),
      })
    );
  }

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
          description: data.description ?? null,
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
    if (!record) {
      return null;
    }
    const [enriched] = await this.enrichEvents([record]);
    return enriched ?? null;
  }

  async findByEventCode(eventCode: string): Promise<EventEntity | null> {
    const record = await this.prisma.event.findUnique({
      where: { eventCode },
      include: INCLUDE_TICKET_CLASSES,
    });
    if (!record) {
      return null;
    }
    const [enriched] = await this.enrichEvents([record]);
    return enriched ?? null;
  }

  private async fetchPaginated(
    where: Prisma.EventWhereInput,
    pagination: PaginationParams,
    options?: {
      sortBy?: 'date' | 'most_hyped';
      hypeInterval?: HypeInterval;
      now?: Date;
    }
  ): Promise<PaginatedEventsResult> {
    const page = pagination.page || DEFAULT_EVENTS_PAGE;
    const limit = pagination.limit || DEFAULT_EVENTS_LIMIT;
    const skip = (page - 1) * limit;
    const now = options?.now ?? new Date();

    if (options?.sortBy === 'most_hyped') {
      const candidates = await this.prisma.event.findMany({
        where,
        select: {
          id: true,
          eventStart: true,
          createdAt: true,
        },
        orderBy: [{ eventStart: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      });

      const totalItems = candidates.length;
      const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

      if (totalItems === 0) {
        return {
          events: [],
          pagination: {
            page,
            limit,
            totalItems: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPrevPage: page > 1,
          },
        };
      }

      const candidateIds = candidates.map((c) => c.id);
      const cutoff = options.hypeInterval
        ? getHypeIntervalCutoff(options.hypeInterval, now)
        : null;

      const rankedHypes = await this.prisma.eventHype.groupBy({
        by: ['eventId'],
        where: {
          eventId: { in: candidateIds },
          ...(cutoff ? { createdAt: { gte: cutoff } } : {}),
        },
        _count: { _all: true },
      });

      const rankCountMap = new Map<string, number>();
      for (const row of rankedHypes) {
        rankCountMap.set(row.eventId, row._count._all);
      }

      const sortedCandidates = [...candidates].sort((a, b) => {
        const hypeDiff =
          (rankCountMap.get(b.id) ?? 0) - (rankCountMap.get(a.id) ?? 0);
        if (hypeDiff !== 0) {
          return hypeDiff;
        }
        const startDiff = a.eventStart.getTime() - b.eventStart.getTime();
        if (startDiff !== 0) {
          return startDiff;
        }
        return a.createdAt.getTime() - b.createdAt.getTime();
      });

      const pageIds = sortedCandidates
        .slice(skip, skip + limit)
        .map((c) => c.id);

      const pageRecords =
        pageIds.length > 0
          ? await this.prisma.event.findMany({
              where: { id: { in: pageIds } },
              include: INCLUDE_TICKET_CLASSES,
            })
          : [];

      const recordById = new Map(pageRecords.map((r) => [r.id, r]));
      const orderedRecords = pageIds
        .map((id) => recordById.get(id))
        .filter((r): r is EventWithClasses => r !== undefined);

      const events = await this.enrichEvents(
        orderedRecords,
        options.hypeInterval,
        now
      );

      return {
        events,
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
    const events = await this.enrichEvents(records, options?.hypeInterval, now);

    return {
      events,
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
    },
    options?: EventQueryOptions
  ): Promise<PaginatedEventsResult> {
    return this.fetchPaginated({ eventStart: { gt: now } }, pagination, {
      sortBy: options?.sortBy,
      hypeInterval: options?.hypeInterval,
      now,
    });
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

    return this.fetchPaginated(where, pagination, {
      sortBy: filters.sortBy,
      hypeInterval: filters.hypeInterval,
      now,
    });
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
      return await this.prisma
        .$transaction(async (tx) => {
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
              ...(data.category !== undefined
                ? { category: data.category }
                : {}),
              ...(data.description !== undefined
                ? { description: data.description }
                : {}),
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

          return record;
        })
        .then(async (record) => {
          const [enriched] = await this.enrichEvents([record]);
          return enriched;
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
      return await this.prisma
        .$transaction(async (tx) => {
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
          return updated;
        })
        .then(async (updated) => {
          const [enriched] = await this.enrichEvents([updated]);
          return enriched;
        });
    } catch (error) {
      if (isKnownPrismaError(error, 'P2025')) {
        throw ERRORS.EVENT_NOT_FOUND;
      }
      throw error;
    }
  }

  async hypeEvent(eventId: string, userId: string): Promise<HypeEventResult> {
    try {
      const hype = await this.prisma.eventHype.create({
        data: { eventId, userId },
      });

      const hypeCount = await this.prisma.eventHype.count({
        where: { eventId },
      });

      return {
        hype: {
          id: hype.id,
          eventId: hype.eventId,
          userId: hype.userId,
          createdAt: hype.createdAt,
        },
        hypeCount,
        hasHyped: true,
      };
    } catch (error) {
      if (isKnownPrismaError(error, 'P2002')) {
        throw ERRORS.EVENT_ALREADY_HYPED;
      }
      if (isKnownPrismaError(error, 'P2003')) {
        throw ERRORS.EVENT_NOT_FOUND;
      }
      throw error;
    }
  }

  async findHypedByUser(userId: string): Promise<EventEntity[]> {
    const hypes = await this.prisma.eventHype.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }],
      include: {
        event: {
          include: INCLUDE_TICKET_CLASSES,
        },
      },
    });

    const events = await this.enrichEvents(hypes.map((h) => h.event));
    return events.map((ev) => ({ ...ev, hasHyped: true }));
  }

  async findHypedEventIdsByUser(
    userId: string,
    eventIds: string[]
  ): Promise<Set<string>> {
    if (eventIds.length === 0) {
      return new Set();
    }

    const records = await this.prisma.eventHype.findMany({
      where: {
        userId,
        eventId: { in: eventIds },
      },
      select: { eventId: true },
    });

    return new Set(records.map((r) => r.eventId));
  }
}
