import { Event, Prisma, PrismaClient } from '@prisma/client';
import defaultPrisma from '../../config/database';
import { ERRORS } from '../../errors';
import {
  CreateEventData,
  DEFAULT_EVENTS_LIMIT,
  DEFAULT_EVENTS_PAGE,
  EventEntity,
  EventSearchFilters,
  PaginatedEventsResult,
  PaginationParams,
  UpdateEventData,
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
  addSeats(id: string, seats: number): Promise<EventEntity>;
}

function mapPrismaEvent(record: Event): EventEntity {
  return {
    id: record.id,
    eventCode: record.eventCode,
    name: record.name,
    venue: record.venue,
    category: record.category,
    eventStart: record.eventStart,
    ticketPrice: Number(record.ticketPrice),
    availableSeats: record.availableSeats,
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

export class PrismaEventRepository implements IEventRepository {
  constructor(private readonly prisma: PrismaClient = defaultPrisma) {}

  async create(data: CreateEventData): Promise<EventEntity> {
    try {
      const record = await this.prisma.event.create({
        data: {
          eventCode: data.eventCode,
          name: data.name,
          venue: data.venue,
          category: data.category,
          eventStart: data.eventStart,
          ticketPrice: data.ticketPrice,
          availableSeats: data.availableSeats,
        },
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
    });
    return record ? mapPrismaEvent(record) : null;
  }

  async findByEventCode(eventCode: string): Promise<EventEntity | null> {
    const record = await this.prisma.event.findUnique({
      where: { eventCode },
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

  async update(id: string, data: UpdateEventData): Promise<EventEntity> {
    try {
      const record = await this.prisma.event.update({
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
          ...(data.ticketPrice !== undefined
            ? { ticketPrice: data.ticketPrice }
            : {}),
          ...(data.availableSeats !== undefined
            ? { availableSeats: data.availableSeats }
            : {}),
        },
      });
      return mapPrismaEvent(record);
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

  async addSeats(id: string, seats: number): Promise<EventEntity> {
    try {
      const record = await this.prisma.event.update({
        where: { id },
        data: {
          availableSeats: {
            increment: seats,
          },
        },
      });
      return mapPrismaEvent(record);
    } catch (error) {
      if (isKnownPrismaError(error, 'P2025')) {
        throw ERRORS.EVENT_NOT_FOUND;
      }
      throw error;
    }
  }
}
