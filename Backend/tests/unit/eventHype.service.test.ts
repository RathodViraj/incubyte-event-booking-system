import { ERRORS } from '../../src/errors';
import { IEventRepository } from '../../src/modules/events/event.repository';
import { EventService } from '../../src/modules/events/event.service';
import {
  calculateBookingPercentage,
  getHypeIntervalCutoff,
  EventEntity,
} from '../../src/modules/events/event.types';

describe('EventService hype, intervals & popularity math (unit)', () => {
  const fixedNow = new Date('2026-12-12T12:00:00.000Z');
  const futureDate = new Date('2027-02-01T18:00:00.000Z');
  const pastDate = new Date('2026-12-10T18:00:00.000Z');
  const eventId = '11111111-1111-4111-8111-111111111111';
  const userId = '22222222-2222-4222-8222-222222222222';
  const otherUserId = '33333333-3333-4333-8333-333333333333';

  let mockEventRepository: jest.Mocked<IEventRepository>;
  let eventService: EventService;

  const sampleEvent: EventEntity = {
    id: eventId,
    eventCode: 'HYPE-2027',
    name: 'Bassline Arena',
    venue: 'Dome Hall',
    category: 'music',
    description: 'Massive audiovisual live performance.',
    eventStart: futureDate,
    googleMapsUrl: null,
    gstRate: 18,
    currency: 'INR',
    ticketPrice: 999,
    availableSeats: 50,
    ticketClasses: [
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        eventId,
        name: 'General',
        price: 999,
        availableSeats: 50,
        currency: 'INR',
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
    ],
    hypeCount: 5,
    hasHyped: false,
    bookedTickets: 50,
    totalCapacity: 100,
    bookingPercentage: 50,
    createdAt: fixedNow,
    updatedAt: fixedNow,
  };

  beforeEach(() => {
    mockEventRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      findByEventCode: jest.fn(),
      findUpcoming: jest.fn(),
      searchUpcoming: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      addSeats: jest.fn(),
      hypeEvent: jest.fn(),
      findHypedByUser: jest.fn(),
    };

    eventService = new EventService(mockEventRepository, () => fixedNow);
  });

  it('computes booking percentage across total booked tickets and capacity safely', () => {
    expect(calculateBookingPercentage(0, 100)).toBe(0);
    expect(calculateBookingPercentage(50, 100)).toBe(50);
    expect(calculateBookingPercentage(90, 100)).toBe(90);
    expect(calculateBookingPercentage(100, 100)).toBe(100);
    expect(calculateBookingPercentage(1, 3)).toBe(33.33);
    expect(calculateBookingPercentage(0, 0)).toBe(0);
  });

  it('computes accurate cutoff timestamps for 24h, 3d, and 7d hype intervals', () => {
    expect(getHypeIntervalCutoff('24h', fixedNow).toISOString()).toBe(
      '2026-12-11T12:00:00.000Z'
    );
    expect(getHypeIntervalCutoff('3d', fixedNow).toISOString()).toBe(
      '2026-12-09T12:00:00.000Z'
    );
    expect(getHypeIntervalCutoff('7d', fixedNow).toISOString()).toBe(
      '2026-12-05T12:00:00.000Z'
    );
  });

  it('throws EVENT_NOT_FOUND when hyping a non-existent event', async () => {
    mockEventRepository.findById.mockResolvedValue(null);

    await expect(eventService.hypeEvent(eventId, userId)).rejects.toMatchObject(
      {
        errorCode: ERRORS.EVENT_NOT_FOUND.errorCode,
        statusCode: 404,
      }
    );
  });

  it('throws EVENT_ALREADY_STARTED when hyping a past or started event', async () => {
    mockEventRepository.findById.mockResolvedValue({
      ...sampleEvent,
      eventStart: pastDate,
    });

    await expect(eventService.hypeEvent(eventId, userId)).rejects.toMatchObject(
      {
        errorCode: ERRORS.EVENT_ALREADY_STARTED.errorCode,
        statusCode: 400,
      }
    );
    expect(mockEventRepository.hypeEvent).not.toHaveBeenCalled();
  });

  it('records unique user hype and forwards duplicate conflict errors cleanly', async () => {
    mockEventRepository.findById.mockResolvedValue(sampleEvent);
    mockEventRepository.hypeEvent.mockResolvedValueOnce({
      hype: {
        id: 'hype-1',
        eventId,
        userId,
        createdAt: fixedNow,
      },
      hypeCount: 6,
      hasHyped: true,
    });

    const result = await eventService.hypeEvent(eventId, userId);
    expect(result.hypeCount).toBe(6);
    expect(result.hasHyped).toBe(true);

    mockEventRepository.hypeEvent.mockRejectedValueOnce(
      ERRORS.EVENT_ALREADY_HYPED
    );
    await expect(eventService.hypeEvent(eventId, userId)).rejects.toMatchObject(
      {
        errorCode: ERRORS.EVENT_ALREADY_HYPED.errorCode,
        statusCode: 409,
      }
    );
  });

  it('prevents admin role from hyping an event with 403 FORBIDDEN', async () => {
    await expect(
      eventService.hypeEvent(eventId, userId, 'admin')
    ).rejects.toMatchObject({
      errorCode: ERRORS.FORBIDDEN.errorCode,
      statusCode: 403,
    });
    expect(mockEventRepository.hypeEvent).not.toHaveBeenCalled();
  });

  it('prevents a user from fetching another user hyped events', async () => {
    await expect(
      eventService.getUserHypedEvents(userId, otherUserId)
    ).rejects.toMatchObject({
      errorCode: ERRORS.FORBIDDEN.errorCode,
      statusCode: 403,
    });

    mockEventRepository.findHypedByUser.mockResolvedValue([sampleEvent]);
    const ownHyped = await eventService.getUserHypedEvents(userId, userId);
    expect(ownHyped).toEqual([sampleEvent]);
    expect(mockEventRepository.findHypedByUser).toHaveBeenCalledWith(userId);
  });
});
