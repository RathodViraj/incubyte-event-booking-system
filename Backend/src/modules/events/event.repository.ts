import { Event, Prisma, PrismaClient } from '@prisma/client';
import defaultPrisma from '../../config/database';
import { ERRORS } from '../../errors';
import {
  CreateEventData,
  EventEntity,
  EventSearchFilters,
  UpdateEventData,
} from './event.types';

export interface IEventRepository {
  create(data: CreateEventData): Promise<EventEntity>;
  findById(id: string): Promise<EventEntity | null>;
  findByEventCode(eventCode: string): Promise<EventEntity | null>;
  findUpcoming(now: Date): Promise<EventEntity[]>;
  searchUpcoming(
    filters: EventSearchFilters,
    now: Date
  ): Promise<EventEntity[]>;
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

  async findUpcoming(now: Date): Promise<EventEntity[]> {
    const records = await this.prisma.event.findMany({
      where: {
        eventStart: { gt: now },
      },
      orderBy: [{ eventStart: 'asc' }, { createdAt: 'asc' }],
    });
    return records.map(mapPrismaEvent);
  }

  async searchUpcoming(
    filters: EventSearchFilters,
    now: Date
  ): Promise<EventEntity[]> {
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

    const records = await this.prisma.event.findMany({
      where,
      orderBy: [{ eventStart: 'asc' }, { createdAt: 'asc' }],
    });
    return records.map(mapPrismaEvent);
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
