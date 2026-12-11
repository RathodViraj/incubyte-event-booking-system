import { EventImage, Prisma, PrismaClient } from '@prisma/client';
import defaultPrisma from '../../config/database';
import { ERRORS } from '../../errors';

export interface EventImageRecord {
  id: string;
  eventId: string;
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  isPrimary: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateEventImageInput {
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
}

export interface ReplaceEventImageInput {
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
}

export interface IEventImageRepository {
  findByEventId(eventId: string): Promise<EventImageRecord[]>;
  findPrimaryByEventId(eventId: string): Promise<EventImageRecord | null>;
  findById(imageId: string): Promise<EventImageRecord | null>;
  countByEventId(eventId: string): Promise<number>;
  createMany(
    eventId: string,
    inputs: CreateEventImageInput[]
  ): Promise<EventImageRecord[]>;
  replaceImage(
    eventId: string,
    imageId: string,
    input: ReplaceEventImageInput
  ): Promise<{ updated: EventImageRecord; previousStorageKey: string }>;
  setPrimaryImage(
    eventId: string,
    imageId: string
  ): Promise<EventImageRecord[]>;
  deleteImage(
    eventId: string,
    imageId: string
  ): Promise<{ deletedStorageKey: string; remaining: EventImageRecord[] }>;
}

function mapEventImage(record: EventImage): EventImageRecord {
  return {
    id: record.id,
    eventId: record.eventId,
    storageKey: record.storageKey,
    originalFilename: record.originalFilename,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    isPrimary: record.isPrimary,
    sortOrder: record.sortOrder,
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

const IMAGE_ORDER_BY = [
  { isPrimary: 'desc' as const },
  { sortOrder: 'asc' as const },
  { createdAt: 'asc' as const },
];

export class PrismaEventImageRepository implements IEventImageRepository {
  constructor(private readonly prisma: PrismaClient = defaultPrisma) {}

  async findByEventId(eventId: string): Promise<EventImageRecord[]> {
    const records = await this.prisma.eventImage.findMany({
      where: { eventId },
      orderBy: IMAGE_ORDER_BY,
    });
    return records.map(mapEventImage);
  }

  async findPrimaryByEventId(
    eventId: string
  ): Promise<EventImageRecord | null> {
    const record = await this.prisma.eventImage.findFirst({
      where: { eventId, isPrimary: true },
    });
    if (record) {
      return mapEventImage(record);
    }

    const fallback = await this.prisma.eventImage.findFirst({
      where: { eventId },
      orderBy: IMAGE_ORDER_BY,
    });
    return fallback ? mapEventImage(fallback) : null;
  }

  async findById(imageId: string): Promise<EventImageRecord | null> {
    const record = await this.prisma.eventImage.findUnique({
      where: { id: imageId },
    });
    return record ? mapEventImage(record) : null;
  }

  async countByEventId(eventId: string): Promise<number> {
    return this.prisma.eventImage.count({ where: { eventId } });
  }

  async createMany(
    eventId: string,
    inputs: CreateEventImageInput[]
  ): Promise<EventImageRecord[]> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.eventImage.findMany({
        where: { eventId },
        orderBy: IMAGE_ORDER_BY,
      });

      if (existing.length + inputs.length > 3) {
        throw ERRORS.MAX_EVENT_IMAGES_EXCEEDED;
      }

      const hasPrimary = existing.some((img) => img.isPrimary);
      const nextSortStart =
        existing.length === 0
          ? 0
          : Math.max(...existing.map((img) => img.sortOrder)) + 1;

      for (let i = 0; i < inputs.length; i += 1) {
        const item = inputs[i];
        await tx.eventImage.create({
          data: {
            eventId,
            storageKey: item.storageKey,
            originalFilename: item.originalFilename.slice(0, 255),
            mimeType: item.mimeType,
            sizeBytes: item.sizeBytes,
            isPrimary: !hasPrimary && i === 0,
            sortOrder: nextSortStart + i,
          },
        });
      }

      const all = await tx.eventImage.findMany({
        where: { eventId },
        orderBy: IMAGE_ORDER_BY,
      });
      return all.map(mapEventImage);
    });
  }

  async replaceImage(
    eventId: string,
    imageId: string,
    input: ReplaceEventImageInput
  ): Promise<{ updated: EventImageRecord; previousStorageKey: string }> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.eventImage.findFirst({
        where: { id: imageId, eventId },
      });
      if (!existing) {
        throw ERRORS.EVENT_IMAGE_NOT_FOUND;
      }

      const updated = await tx.eventImage.update({
        where: { id: imageId },
        data: {
          storageKey: input.storageKey,
          originalFilename: input.originalFilename.slice(0, 255),
          mimeType: input.mimeType,
          sizeBytes: input.sizeBytes,
        },
      });

      return {
        updated: mapEventImage(updated),
        previousStorageKey: existing.storageKey,
      };
    });
  }

  async setPrimaryImage(
    eventId: string,
    imageId: string
  ): Promise<EventImageRecord[]> {
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.eventImage.findFirst({
        where: { id: imageId, eventId },
      });
      if (!target) {
        throw ERRORS.EVENT_IMAGE_NOT_FOUND;
      }

      await tx.eventImage.updateMany({
        where: { eventId, isPrimary: true },
        data: { isPrimary: false },
      });

      await tx.eventImage.update({
        where: { id: imageId },
        data: { isPrimary: true },
      });

      const all = await tx.eventImage.findMany({
        where: { eventId },
        orderBy: IMAGE_ORDER_BY,
      });
      return all.map(mapEventImage);
    });
  }

  async deleteImage(
    eventId: string,
    imageId: string
  ): Promise<{ deletedStorageKey: string; remaining: EventImageRecord[] }> {
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.eventImage.findFirst({
        where: { id: imageId, eventId },
      });
      if (!target) {
        throw ERRORS.EVENT_IMAGE_NOT_FOUND;
      }

      try {
        await tx.eventImage.delete({ where: { id: imageId } });
      } catch (error) {
        if (isKnownPrismaError(error, 'P2025')) {
          throw ERRORS.EVENT_IMAGE_NOT_FOUND;
        }
        throw error;
      }

      const remaining = await tx.eventImage.findMany({
        where: { eventId },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      });

      if (
        target.isPrimary &&
        remaining.length > 0 &&
        !remaining.some((img) => img.isPrimary)
      ) {
        await tx.eventImage.update({
          where: { id: remaining[0].id },
          data: { isPrimary: true },
        });
        const refreshed = await tx.eventImage.findMany({
          where: { eventId },
          orderBy: IMAGE_ORDER_BY,
        });
        return {
          deletedStorageKey: target.storageKey,
          remaining: refreshed.map(mapEventImage),
        };
      }

      return {
        deletedStorageKey: target.storageKey,
        remaining: remaining.map(mapEventImage),
      };
    });
  }
}
