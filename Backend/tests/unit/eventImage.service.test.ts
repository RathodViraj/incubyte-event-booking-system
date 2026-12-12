import { ERRORS } from '../../src/errors';
import { IEventRepository } from '../../src/modules/events/event.repository';
import { EventEntity } from '../../src/modules/events/event.types';
import {
  EventImageRecord,
  IEventImageRepository,
} from '../../src/modules/events/eventImage.repository';
import { EventImageService } from '../../src/modules/events/eventImage.service';
import {
  IImageStorageProvider,
  MAX_IMAGE_FILE_SIZE_BYTES,
} from '../../src/modules/storage/imageStorage.types';

const pngBuffer = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const jpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

describe('EventImageService (unit)', () => {
  let mockEventRepo: jest.Mocked<IEventRepository>;
  let mockImageRepo: jest.Mocked<IEventImageRepository>;
  let mockStorage: jest.Mocked<IImageStorageProvider>;
  let service: EventImageService;

  const eventId = '11111111-1111-4111-8111-111111111111';
  const now = new Date('2026-12-11T12:00:00.000Z');

  const sampleEvent: EventEntity = {
    id: eventId,
    eventCode: 'CONF-2027',
    name: 'Tech Conf',
    venue: 'Hall A',
    category: 'conference',
    description: null,
    eventStart: new Date('2027-06-15T18:00:00.000Z'),
    googleMapsUrl: null,
    gstRate: 18,
    currency: 'INR',
    ticketPrice: 500,
    availableSeats: 100,
    ticketClasses: [],
    hypeCount: 0,
    bookedTickets: 0,
    totalCapacity: 100,
    bookingPercentage: 0,
    createdAt: now,
    updatedAt: now,
  };

  const makeImageRecord = (
    id: string,
    isPrimary: boolean,
    sortOrder = 0
  ): EventImageRecord => ({
    id,
    eventId,
    storageKey: `events/${eventId}/${id}.png`,
    originalFilename: `${id}.png`,
    mimeType: 'image/png',
    sizeBytes: pngBuffer.length,
    isPrimary,
    sortOrder,
    createdAt: now,
    updatedAt: now,
  });

  beforeEach(() => {
    mockEventRepo = {
      create: jest.fn(),
      findById: jest.fn().mockResolvedValue(sampleEvent),
      findByEventCode: jest.fn(),
      findUpcoming: jest.fn(),
      searchUpcoming: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      addSeats: jest.fn(),
      hypeEvent: jest.fn(),
      findHypedByUser: jest.fn(),
    };

    mockImageRepo = {
      findByEventId: jest.fn(),
      findPrimaryByEventId: jest.fn(),
      findById: jest.fn(),
      countByEventId: jest.fn(),
      createMany: jest.fn(),
      replaceImage: jest.fn(),
      setPrimaryImage: jest.fn(),
      deleteImage: jest.fn(),
    };

    mockStorage = {
      save: jest
        .fn()
        .mockImplementation(async ({ eventId: eid, extension }) => {
          const key = `events/${eid}/${Math.random().toString(36).slice(2)}${extension}`;
          return { storageKey: key, publicUrl: `/api/uploads/${key}` };
        }),
      delete: jest.fn().mockResolvedValue(undefined),
      getPublicUrl: jest.fn((key) => `/api/uploads/${key}`),
    };

    service = new EventImageService(mockEventRepo, mockImageRepo, mockStorage);
  });

  it('rejects unsupported MIME types and mismatched magic bytes', async () => {
    mockImageRepo.countByEventId.mockResolvedValue(0);

    await expect(
      service.uploadImages(eventId, [
        {
          buffer: Buffer.from('hello world text'),
          mimetype: 'image/png',
          originalname: 'fake.png',
          size: 16,
        },
      ])
    ).rejects.toBe(ERRORS.INVALID_IMAGE_TYPE);

    await expect(
      service.uploadImages(eventId, [
        {
          buffer: Buffer.from('<svg></svg>'),
          mimetype: 'image/svg+xml',
          originalname: 'bad.svg',
          size: 11,
        },
      ])
    ).rejects.toBe(ERRORS.INVALID_IMAGE_TYPE);

    expect(mockStorage.save).not.toHaveBeenCalled();
  });

  it('rejects files exceeding 10 MB limit', async () => {
    mockImageRepo.countByEventId.mockResolvedValue(0);

    await expect(
      service.uploadImages(eventId, [
        {
          buffer: pngBuffer,
          mimetype: 'image/png',
          originalname: 'huge.png',
          size: MAX_IMAGE_FILE_SIZE_BYTES + 1,
        },
      ])
    ).rejects.toBe(ERRORS.IMAGE_FILE_TOO_LARGE);

    expect(mockStorage.save).not.toHaveBeenCalled();
  });

  it('enforces max 3 images per event', async () => {
    mockImageRepo.countByEventId.mockResolvedValue(2);

    await expect(
      service.uploadImages(eventId, [
        {
          buffer: pngBuffer,
          mimetype: 'image/png',
          originalname: 'three.png',
          size: pngBuffer.length,
        },
        {
          buffer: jpegBuffer,
          mimetype: 'image/jpeg',
          originalname: 'four.jpg',
          size: jpegBuffer.length,
        },
      ])
    ).rejects.toBe(ERRORS.MAX_EVENT_IMAGES_EXCEEDED);

    expect(mockStorage.save).not.toHaveBeenCalled();
  });

  it('cleans up stored files if DB persistence fails after upload', async () => {
    mockImageRepo.countByEventId.mockResolvedValue(0);
    mockStorage.save.mockResolvedValue({
      storageKey: `events/${eventId}/saved.png`,
      publicUrl: `/api/uploads/events/${eventId}/saved.png`,
    });
    mockImageRepo.createMany.mockRejectedValue(new Error('DB write failed'));

    await expect(
      service.uploadImages(eventId, [
        {
          buffer: pngBuffer,
          mimetype: 'image/png',
          originalname: 'poster.png',
          size: pngBuffer.length,
        },
      ])
    ).rejects.toThrow('DB write failed');

    expect(mockStorage.delete).toHaveBeenCalledWith(
      `events/${eventId}/saved.png`
    );
  });

  it('deletes old stored file when replacing an image', async () => {
    const existing = makeImageRecord('img-1', true, 0);
    const updated = {
      ...existing,
      storageKey: `events/${eventId}/new.jpg`,
      mimeType: 'image/jpeg',
    };
    mockImageRepo.findById.mockResolvedValue(existing);
    mockStorage.save.mockResolvedValue({
      storageKey: `events/${eventId}/new.jpg`,
      publicUrl: `/api/uploads/events/${eventId}/new.jpg`,
    });
    mockImageRepo.replaceImage.mockResolvedValue({
      updated,
      previousStorageKey: existing.storageKey,
    });
    mockImageRepo.findByEventId.mockResolvedValue([updated]);

    const result = await service.replaceImage(eventId, 'img-1', {
      buffer: jpegBuffer,
      mimetype: 'image/jpeg',
      originalname: 'replacement.jpg',
      size: jpegBuffer.length,
    });

    expect(mockStorage.delete).toHaveBeenCalledWith(existing.storageKey);
    expect(result.image.url).toBe(`/api/uploads/events/${eventId}/new.jpg`);
  });

  it('deletes stored file on image removal and returns updated primary image', async () => {
    const img2 = makeImageRecord('img-2', true, 1);
    mockImageRepo.deleteImage.mockResolvedValue({
      deletedStorageKey: `events/${eventId}/img-1.png`,
      remaining: [img2],
    });

    const result = await service.deleteImage(eventId, 'img-1');

    expect(mockStorage.delete).toHaveBeenCalledWith(
      `events/${eventId}/img-1.png`
    );
    expect(result.primaryImage?.id).toBe('img-2');
  });
});
