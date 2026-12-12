import { ERRORS } from '../../src/errors';
import { IEventRepository } from '../../src/modules/events/event.repository';
import { EventService } from '../../src/modules/events/event.service';
import { EventEntity } from '../../src/modules/events/event.types';

describe('EventService (unit)', () => {
  let mockEventRepository: jest.Mocked<IEventRepository>;
  let eventService: EventService;

  const fixedNow = new Date('2026-12-11T12:00:00.000Z');
  const futureDate = new Date('2027-01-15T18:00:00.000Z');
  const pastDate = new Date('2026-12-10T18:00:00.000Z');

  const sampleEvent: EventEntity = {
    id: '11111111-1111-4111-8111-111111111111',
    eventCode: 'CONF-2027',
    name: 'Dev Summit',
    venue: 'Main Hall',
    category: 'conference',
    description: null,
    eventStart: futureDate,
    googleMapsUrl: null,
    gstRate: 0,
    currency: 'INR',
    ticketPrice: 75,
    availableSeats: 120,
    ticketClasses: [
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        eventId: '11111111-1111-4111-8111-111111111111',
        name: 'General',
        price: 75,
        availableSeats: 120,
        currency: 'INR',
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
    ],
    hypeCount: 0,
    bookedTickets: 0,
    totalCapacity: 120,
    bookingPercentage: 0,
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

  describe('createEvent', () => {
    it('creates an event when eventCode is unique and eventStart is in the future', async () => {
      mockEventRepository.findByEventCode.mockResolvedValue(null);
      mockEventRepository.create.mockResolvedValue(sampleEvent);

      const result = await eventService.createEvent({
        eventCode: 'CONF-2027',
        name: 'Dev Summit',
        venue: 'Main Hall',
        category: 'conference',
        eventStart: futureDate,
        ticketPrice: 75,
        availableSeats: 120,
      });

      expect(mockEventRepository.findByEventCode).toHaveBeenCalledWith(
        'CONF-2027'
      );
      expect(mockEventRepository.create).toHaveBeenCalledWith({
        eventCode: 'CONF-2027',
        name: 'Dev Summit',
        venue: 'Main Hall',
        category: 'conference',
        eventStart: futureDate,
        ticketPrice: 75,
        availableSeats: 120,
      });
      expect(result).toEqual(sampleEvent);
    });

    it('rejects creating an event with an eventStart in the past or at current time', async () => {
      await expect(
        eventService.createEvent({
          eventCode: 'PAST-2026',
          name: 'Past Event',
          venue: 'Main Hall',
          category: 'conference',
          eventStart: pastDate,
          ticketPrice: 50,
          availableSeats: 10,
        })
      ).rejects.toBe(ERRORS.INVALID_EVENT_DATE);

      await expect(
        eventService.createEvent({
          eventCode: 'NOW-2026',
          name: 'Current Event',
          venue: 'Main Hall',
          category: 'conference',
          eventStart: fixedNow,
          ticketPrice: 50,
          availableSeats: 10,
        })
      ).rejects.toBe(ERRORS.INVALID_EVENT_DATE);

      expect(mockEventRepository.create).not.toHaveBeenCalled();
    });

    it('rejects creating an event when eventCode already exists', async () => {
      mockEventRepository.findByEventCode.mockResolvedValue(sampleEvent);

      await expect(
        eventService.createEvent({
          eventCode: 'CONF-2027',
          name: 'Duplicate Event',
          venue: 'Other Hall',
          category: 'conference',
          eventStart: futureDate,
          ticketPrice: 50,
          availableSeats: 20,
        })
      ).rejects.toBe(ERRORS.EVENT_CODE_ALREADY_EXISTS);

      expect(mockEventRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('listUpcomingEvents & searchEvents', () => {
    const samplePage = {
      events: [sampleEvent],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    };

    it('delegates listing upcoming events with current timestamp and default pagination', async () => {
      mockEventRepository.findUpcoming.mockResolvedValue(samplePage);

      const result = await eventService.listUpcomingEvents();

      expect(mockEventRepository.findUpcoming).toHaveBeenCalledWith(fixedNow, {
        page: 1,
        limit: 10,
      });
      expect(result).toEqual(samplePage);
    });

    it('delegates searching upcoming events with filters, pagination, and current timestamp', async () => {
      const filters = {
        name: 'Summit',
        minPrice: 20,
        maxPrice: 100,
      };
      const pagination = { page: 2, limit: 5 };
      mockEventRepository.searchUpcoming.mockResolvedValue({
        ...samplePage,
        pagination: {
          page: 2,
          limit: 5,
          totalItems: 8,
          totalPages: 2,
          hasNextPage: false,
          hasPrevPage: true,
        },
      });

      const result = await eventService.searchEvents(filters, pagination);

      expect(mockEventRepository.searchUpcoming).toHaveBeenCalledWith(
        filters,
        fixedNow,
        pagination
      );
      expect(result.events).toEqual([sampleEvent]);
      expect(result.pagination.page).toBe(2);
    });
  });

  describe('updateEvent', () => {
    it('updates an event while retaining its own eventCode', async () => {
      const updatedEvent = { ...sampleEvent, name: 'Updated Dev Summit' };
      mockEventRepository.findById.mockResolvedValue(sampleEvent);
      mockEventRepository.findByEventCode.mockResolvedValue(sampleEvent);
      mockEventRepository.update.mockResolvedValue(updatedEvent);

      const result = await eventService.updateEvent(sampleEvent.id, {
        eventCode: 'CONF-2027',
        name: 'Updated Dev Summit',
      });

      expect(mockEventRepository.update).toHaveBeenCalledWith(sampleEvent.id, {
        eventCode: 'CONF-2027',
        name: 'Updated Dev Summit',
      });
      expect(result).toEqual(updatedEvent);
    });

    it('throws EVENT_NOT_FOUND when updating a nonexistent event', async () => {
      mockEventRepository.findById.mockResolvedValue(null);

      await expect(
        eventService.updateEvent(sampleEvent.id, { name: 'New Name' })
      ).rejects.toBe(ERRORS.EVENT_NOT_FOUND);

      expect(mockEventRepository.update).not.toHaveBeenCalled();
    });

    it('rejects updating eventCode to another existing event code', async () => {
      const otherEvent: EventEntity = {
        ...sampleEvent,
        id: '22222222-2222-4222-8222-222222222222',
        eventCode: 'OTHER-2027',
      };
      mockEventRepository.findById.mockResolvedValue(sampleEvent);
      mockEventRepository.findByEventCode.mockResolvedValue(otherEvent);

      await expect(
        eventService.updateEvent(sampleEvent.id, { eventCode: 'OTHER-2027' })
      ).rejects.toBe(ERRORS.EVENT_CODE_ALREADY_EXISTS);

      expect(mockEventRepository.update).not.toHaveBeenCalled();
    });

    it('rejects updating eventStart to a past or current timestamp', async () => {
      mockEventRepository.findById.mockResolvedValue(sampleEvent);

      await expect(
        eventService.updateEvent(sampleEvent.id, { eventStart: pastDate })
      ).rejects.toBe(ERRORS.INVALID_EVENT_DATE);

      expect(mockEventRepository.update).not.toHaveBeenCalled();
    });
  });

  describe('deleteEvent', () => {
    it('deletes an existing event and returns its id', async () => {
      mockEventRepository.findById.mockResolvedValue(sampleEvent);
      mockEventRepository.delete.mockResolvedValue(undefined);

      const result = await eventService.deleteEvent(sampleEvent.id);

      expect(mockEventRepository.delete).toHaveBeenCalledWith(sampleEvent.id);
      expect(result).toEqual({ id: sampleEvent.id });
    });

    it('throws EVENT_NOT_FOUND when event does not exist', async () => {
      mockEventRepository.findById.mockResolvedValue(null);

      await expect(eventService.deleteEvent(sampleEvent.id)).rejects.toBe(
        ERRORS.EVENT_NOT_FOUND
      );

      expect(mockEventRepository.delete).not.toHaveBeenCalled();
    });

    it('propagates EVENT_HAS_BOOKINGS when repository blocks deletion', async () => {
      mockEventRepository.findById.mockResolvedValue(sampleEvent);
      mockEventRepository.delete.mockRejectedValue(ERRORS.EVENT_HAS_BOOKINGS);

      await expect(eventService.deleteEvent(sampleEvent.id)).rejects.toBe(
        ERRORS.EVENT_HAS_BOOKINGS
      );
    });
  });

  describe('addSeats', () => {
    it('adds seats to an existing event', async () => {
      const updatedEvent = { ...sampleEvent, availableSeats: 170 };
      mockEventRepository.addSeats.mockResolvedValue(updatedEvent);

      const result = await eventService.addSeats(sampleEvent.id, 50);

      expect(mockEventRepository.addSeats).toHaveBeenCalledWith(
        sampleEvent.id,
        50
      );
      expect(result).toEqual(updatedEvent);
    });

    it('adds seats to a specific ticketClassId when provided', async () => {
      const ticketClassId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
      const updatedEvent = { ...sampleEvent, availableSeats: 145 };
      mockEventRepository.addSeats.mockResolvedValue(updatedEvent);

      const result = await eventService.addSeats(
        sampleEvent.id,
        25,
        ticketClassId
      );

      expect(mockEventRepository.addSeats).toHaveBeenCalledWith(
        sampleEvent.id,
        25,
        ticketClassId
      );
      expect(result).toEqual(updatedEvent);
    });

    it('propagates EVENT_NOT_FOUND when adding seats to a missing event', async () => {
      mockEventRepository.addSeats.mockRejectedValue(ERRORS.EVENT_NOT_FOUND);

      await expect(eventService.addSeats(sampleEvent.id, 25)).rejects.toBe(
        ERRORS.EVENT_NOT_FOUND
      );
    });
  });
});
