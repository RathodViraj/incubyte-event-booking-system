import { ERRORS } from '../../errors';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  AllowedImageMimeType,
  IImageStorageProvider,
  MAX_IMAGE_FILE_SIZE_BYTES,
  MAX_IMAGES_PER_EVENT,
  MIME_TYPE_TO_EXTENSION,
} from '../storage/imageStorage.types';
import { IEventRepository } from './event.repository';
import {
  EventImageRecord,
  IEventImageRepository,
} from './eventImage.repository';

export interface UploadedImageFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

export interface EventImageDto {
  id: string;
  eventId: string;
  url: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  isPrimary: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface EventImagesListResponse {
  eventId: string;
  images: EventImageDto[];
  primaryImage: EventImageDto | null;
}

function isAllowedMimeType(value: string): value is AllowedImageMimeType {
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(value);
}

function hasValidMagicBytes(
  buffer: Buffer,
  mimeType: AllowedImageMimeType
): boolean {
  if (mimeType === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }

  if (mimeType === 'image/jpeg') {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }

  return false;
}

export function validateUploadedImageFile(
  file: UploadedImageFile
): AllowedImageMimeType {
  if (file.size <= 0 || file.buffer.length === 0) {
    throw ERRORS.INVALID_IMAGE_TYPE;
  }

  if (
    file.size > MAX_IMAGE_FILE_SIZE_BYTES ||
    file.buffer.length > MAX_IMAGE_FILE_SIZE_BYTES
  ) {
    throw ERRORS.IMAGE_FILE_TOO_LARGE;
  }

  if (!isAllowedMimeType(file.mimetype)) {
    throw ERRORS.INVALID_IMAGE_TYPE;
  }

  if (!hasValidMagicBytes(file.buffer, file.mimetype)) {
    throw ERRORS.INVALID_IMAGE_TYPE;
  }

  return file.mimetype;
}

export class EventImageService {
  constructor(
    private readonly eventRepository: IEventRepository,
    private readonly imageRepository: IEventImageRepository,
    private readonly storageProvider: IImageStorageProvider
  ) {}

  private toDto(record: EventImageRecord): EventImageDto {
    return {
      id: record.id,
      eventId: record.eventId,
      url: this.storageProvider.getPublicUrl(record.storageKey),
      originalFilename: record.originalFilename,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      isPrimary: record.isPrimary,
      sortOrder: record.sortOrder,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  private toListResponse(
    eventId: string,
    records: EventImageRecord[]
  ): EventImagesListResponse {
    const images = records.map((record) => this.toDto(record));
    const primaryImage =
      images.find((img) => img.isPrimary) ?? images[0] ?? null;
    return { eventId, images, primaryImage };
  }

  private async ensureEventExists(eventId: string): Promise<void> {
    const existing = await this.eventRepository.findById(eventId);
    if (!existing) {
      throw ERRORS.EVENT_NOT_FOUND;
    }
  }

  validateFiles(files: UploadedImageFile[]): AllowedImageMimeType[] {
    if (files.length > MAX_IMAGES_PER_EVENT) {
      throw ERRORS.MAX_EVENT_IMAGES_EXCEEDED;
    }
    return files.map((file) => validateUploadedImageFile(file));
  }

  async listEventImages(eventId: string): Promise<EventImagesListResponse> {
    await this.ensureEventExists(eventId);
    const records = await this.imageRepository.findByEventId(eventId);
    return this.toListResponse(eventId, records);
  }

  async getPrimaryImage(eventId: string): Promise<{
    eventId: string;
    primaryImage: EventImageDto | null;
  }> {
    await this.ensureEventExists(eventId);
    const primary = await this.imageRepository.findPrimaryByEventId(eventId);
    return {
      eventId,
      primaryImage: primary ? this.toDto(primary) : null,
    };
  }

  async uploadImages(
    eventId: string,
    files: UploadedImageFile[]
  ): Promise<EventImagesListResponse> {
    if (!files || files.length === 0) {
      throw ERRORS.IMAGE_FILE_REQUIRED;
    }

    await this.ensureEventExists(eventId);
    const mimeTypes = this.validateFiles(files);

    const existingCount = await this.imageRepository.countByEventId(eventId);
    if (existingCount + files.length > MAX_IMAGES_PER_EVENT) {
      throw ERRORS.MAX_EVENT_IMAGES_EXCEEDED;
    }

    const uploadedKeys: string[] = [];
    try {
      const inputs = [];
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const mimeType = mimeTypes[i];
        const saved = await this.storageProvider.save({
          buffer: file.buffer,
          mimeType,
          extension: MIME_TYPE_TO_EXTENSION[mimeType],
          eventId,
          originalName: file.originalname,
        });
        uploadedKeys.push(saved.storageKey);
        inputs.push({
          storageKey: saved.storageKey,
          originalFilename: file.originalname || `image-${i + 1}`,
          mimeType,
          sizeBytes: file.size,
        });
      }

      const records = await this.imageRepository.createMany(eventId, inputs);
      return this.toListResponse(eventId, records);
    } catch (error) {
      await Promise.allSettled(
        uploadedKeys.map((key) => this.storageProvider.delete(key))
      );
      throw error;
    }
  }

  async replaceImage(
    eventId: string,
    imageId: string,
    file: UploadedImageFile | undefined
  ): Promise<{
    image: EventImageDto;
    images: EventImageDto[];
    primaryImage: EventImageDto | null;
  }> {
    if (!file) {
      throw ERRORS.IMAGE_FILE_REQUIRED;
    }

    await this.ensureEventExists(eventId);
    const existing = await this.imageRepository.findById(imageId);
    if (!existing || existing.eventId !== eventId) {
      throw ERRORS.EVENT_IMAGE_NOT_FOUND;
    }

    const mimeType = validateUploadedImageFile(file);
    const saved = await this.storageProvider.save({
      buffer: file.buffer,
      mimeType,
      extension: MIME_TYPE_TO_EXTENSION[mimeType],
      eventId,
      originalName: file.originalname,
    });

    try {
      const { updated, previousStorageKey } =
        await this.imageRepository.replaceImage(eventId, imageId, {
          storageKey: saved.storageKey,
          originalFilename: file.originalname || existing.originalFilename,
          mimeType,
          sizeBytes: file.size,
        });

      await this.storageProvider
        .delete(previousStorageKey)
        .catch(() => undefined);

      const allRecords = await this.imageRepository.findByEventId(eventId);
      const list = this.toListResponse(eventId, allRecords);
      return {
        image: this.toDto(updated),
        images: list.images,
        primaryImage: list.primaryImage,
      };
    } catch (error) {
      await this.storageProvider
        .delete(saved.storageKey)
        .catch(() => undefined);
      throw error;
    }
  }

  async setPrimaryImage(
    eventId: string,
    imageId: string
  ): Promise<EventImagesListResponse> {
    await this.ensureEventExists(eventId);
    const records = await this.imageRepository.setPrimaryImage(
      eventId,
      imageId
    );
    return this.toListResponse(eventId, records);
  }

  async deleteImage(
    eventId: string,
    imageId: string
  ): Promise<{
    deletedImageId: string;
    images: EventImageDto[];
    primaryImage: EventImageDto | null;
  }> {
    await this.ensureEventExists(eventId);
    const { deletedStorageKey, remaining } =
      await this.imageRepository.deleteImage(eventId, imageId);

    await this.storageProvider.delete(deletedStorageKey).catch(() => undefined);
    const list = this.toListResponse(eventId, remaining);

    return {
      deletedImageId: imageId,
      images: list.images,
      primaryImage: list.primaryImage,
    };
  }
}
