import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { ERRORS } from '../../src/errors';
import { EventController } from '../../src/modules/events/event.controller';
import { IEventRepository } from '../../src/modules/events/event.repository';
import { EventService } from '../../src/modules/events/event.service';
import { EventEntity } from '../../src/modules/events/event.types';

describe('Event routes, auth/admin protection, validation & error responses (unit)', () => {
  const testSecret = 'unit-test-jwt-secret-at-least-32-chars';
  const eventId = '11111111-1111-4111-8111-111111111111';
  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  let mockEventRepository: jest.Mocked<IEventRepository>;
  let userToken: string;
  let adminToken: string;

  const sampleEvent: EventEntity = {
    id: eventId,
    eventCode: 'ROCK-2027',
    name: 'Rock Night',
    venue: 'City Arena',
    category: 'concert',
    description: null,
    eventStart: futureDate,
    googleMapsUrl: 'https://maps.google.com/?q=City+Arena',
    gstRate: 18,
    currency: 'INR',
    ticketPrice: 49.99,
    availableSeats: 100,
    ticketClasses: [
      {
        id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        eventId,
        name: 'General',
        price: 49.99,
        availableSeats: 100,
        currency: 'INR',
        createdAt: new Date('2026-12-11T00:00:00.000Z'),
        updatedAt: new Date('2026-12-11T00:00:00.000Z'),
      },
    ],
    hypeCount: 0,
    bookedTickets: 0,
    totalCapacity: 100,
    bookingPercentage: 0,
    createdAt: new Date('2026-12-11T00:00:00.000Z'),
    updatedAt: new Date('2026-12-11T00:00:00.000Z'),
  };

  function buildTestApp() {
    const service = new EventService(mockEventRepository);
    const controller = new EventController(service);
    return createApp({
      eventController: controller,
    });
  }

  beforeEach(() => {
    process.env.JWT_SECRET = testSecret;
    userToken = jwt.sign(
      { sub: 'u1', email: 'user@example.com', role: 'user' },
      testSecret,
      { expiresIn: '1h' }
    );
    adminToken = jwt.sign(
      { sub: 'a1', email: 'admin@example.com', role: 'admin' },
      testSecret,
      { expiresIn: '1h' }
    );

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
  });

  it('rejects unauthenticated requests to all event endpoints with 401 NO_TOKEN_PROVIDED', async () => {
    const app = buildTestApp();

    const listRes = await request(app).get('/api/events');
    expect(listRes.status).toBe(401);
    expect(listRes.body.error.code).toBe(ERRORS.NO_TOKEN_PROVIDED.errorCode);

    const searchRes = await request(app).get('/api/events/search?name=Rock');
    expect(searchRes.status).toBe(401);
    expect(searchRes.body.error.code).toBe(ERRORS.NO_TOKEN_PROVIDED.errorCode);

    const createRes = await request(app).post('/api/events').send({});
    expect(createRes.status).toBe(401);

    const updateRes = await request(app).put(`/api/events/${eventId}`).send({});
    expect(updateRes.status).toBe(401);

    const deleteRes = await request(app).delete(`/api/events/${eventId}`);
    expect(deleteRes.status).toBe(401);

    const addSeatsRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .send({ seats: 10 });
    expect(addSeatsRes.status).toBe(401);
  });

  it('rejects standard user role on admin-only event endpoints with 403 ADMIN_ONLY_ROUTE', async () => {
    const app = buildTestApp();

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        eventCode: 'ROCK-2027',
        name: 'Rock Night',
        venue: 'City Arena',
        category: 'concert',
        eventStart: futureDate.toISOString(),
        ticketPrice: 49.99,
        availableSeats: 100,
      });
    expect(createRes.status).toBe(403);
    expect(createRes.body.error.code).toBe(ERRORS.ADMIN_ONLY_ROUTE.errorCode);

    const updateRes = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'New Name' });
    expect(updateRes.status).toBe(403);
    expect(updateRes.body.error.code).toBe(ERRORS.ADMIN_ONLY_ROUTE.errorCode);

    const deleteRes = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(deleteRes.status).toBe(403);
    expect(deleteRes.body.error.code).toBe(ERRORS.ADMIN_ONLY_ROUTE.errorCode);

    const addSeatsRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 25 });
    expect(addSeatsRes.status).toBe(403);
    expect(addSeatsRes.body.error.code).toBe(ERRORS.ADMIN_ONLY_ROUTE.errorCode);
  });

  it('allows admin to create an event and returns 201 with event payload', async () => {
    const app = buildTestApp();
    mockEventRepository.findByEventCode.mockResolvedValue(null);
    mockEventRepository.create.mockResolvedValue(sampleEvent);

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'ROCK-2027',
        name: 'Rock Night',
        venue: 'City Arena',
        category: 'concert',
        eventStart: futureDate.toISOString(),
        ticketPrice: 49.99,
        availableSeats: 100,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.event).toMatchObject({
      id: eventId,
      eventCode: 'ROCK-2027',
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'concert',
      ticketPrice: 49.99,
      availableSeats: 100,
    });
  });

  it('allows authenticated user to list upcoming events and search events with pagination', async () => {
    const app = buildTestApp();
    const paginatedResult = {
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
    mockEventRepository.findUpcoming.mockResolvedValue(paginatedResult);
    mockEventRepository.searchUpcoming.mockResolvedValue({
      events: [sampleEvent],
      pagination: {
        page: 2,
        limit: 5,
        totalItems: 6,
        totalPages: 2,
        hasNextPage: false,
        hasPrevPage: true,
      },
    });

    const listRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.success).toBe(true);
    expect(listRes.body.data.events).toHaveLength(1);
    expect(listRes.body.data.pagination).toEqual(paginatedResult.pagination);
    expect(mockEventRepository.findUpcoming).toHaveBeenCalledWith(
      expect.any(Date),
      { page: 1, limit: 10 }
    );

    const searchRes = await request(app)
      .get(
        '/api/events/search?name=rock&minPrice=20&maxPrice=100&page=2&limit=5'
      )
      .set('Authorization', `Bearer ${userToken}`);

    expect(searchRes.status).toBe(200);
    expect(searchRes.body.success).toBe(true);
    expect(searchRes.body.data.events).toHaveLength(1);
    expect(searchRes.body.data.pagination.page).toBe(2);
    expect(mockEventRepository.searchUpcoming).toHaveBeenCalledWith(
      {
        name: 'rock',
        minPrice: 20,
        maxPrice: 100,
      },
      expect.any(Date),
      { page: 2, limit: 5 }
    );

    const invalidPageRes = await request(app)
      .get('/api/events?page=0')
      .set('Authorization', `Bearer ${userToken}`);
    expect(invalidPageRes.status).toBe(422);
    expect(invalidPageRes.body.error.code).toBe(
      ERRORS.VALIDATION_ERROR.errorCode
    );
  });

  it('returns 422 VALIDATION_ERROR for invalid search filters and invalid add-seats payload', async () => {
    const app = buildTestApp();

    const badSearch = await request(app)
      .get('/api/events/search?minPrice=200&maxPrice=50')
      .set('Authorization', `Bearer ${userToken}`);
    expect(badSearch.status).toBe(422);
    expect(badSearch.body.error.code).toBe(ERRORS.VALIDATION_ERROR.errorCode);

    const badSeats = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 0 });
    expect(badSeats.status).toBe(422);
    expect(badSeats.body.error.code).toBe(ERRORS.VALIDATION_ERROR.errorCode);
  });

  it('allows admin to update, delete, and add seats on an event', async () => {
    const app = buildTestApp();
    mockEventRepository.findById.mockResolvedValue(sampleEvent);
    mockEventRepository.update.mockResolvedValue({
      ...sampleEvent,
      name: 'Rock Night Deluxe',
    });
    mockEventRepository.delete.mockResolvedValue(undefined);
    mockEventRepository.addSeats.mockResolvedValue({
      ...sampleEvent,
      availableSeats: 150,
    });

    const updateRes = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Rock Night Deluxe' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.event.name).toBe('Rock Night Deluxe');

    const seatsRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });
    expect(seatsRes.status).toBe(200);
    expect(seatsRes.body.data.event.availableSeats).toBe(150);

    const deleteRes = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data).toEqual({ id: eventId });
  });

  it('maps domain errors and invalid route params consistently through errorHandler', async () => {
    const app = buildTestApp();

    const badParamRes = await request(app)
      .delete('/api/events/not-a-uuid')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badParamRes.status).toBe(422);
    expect(badParamRes.body.error.code).toBe(ERRORS.VALIDATION_ERROR.errorCode);

    mockEventRepository.findByEventCode.mockResolvedValue(sampleEvent);
    const dupCodeRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'ROCK-2027',
        name: 'Duplicate',
        venue: 'Arena',
        category: 'concert',
        eventStart: futureDate.toISOString(),
        ticketPrice: 50,
        availableSeats: 10,
      });
    expect(dupCodeRes.status).toBe(409);
    expect(dupCodeRes.body.error.code).toBe(
      ERRORS.EVENT_CODE_ALREADY_EXISTS.errorCode
    );

    mockEventRepository.findById.mockResolvedValue(sampleEvent);
    mockEventRepository.delete.mockRejectedValue(ERRORS.EVENT_HAS_BOOKINGS);
    const bookedDeleteRes = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(bookedDeleteRes.status).toBe(409);
    expect(bookedDeleteRes.body.error.code).toBe(
      ERRORS.EVENT_HAS_BOOKINGS.errorCode
    );

    mockEventRepository.addSeats.mockRejectedValue(ERRORS.EVENT_NOT_FOUND);
    const missingSeatsRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(missingSeatsRes.status).toBe(404);
    expect(missingSeatsRes.body.error.code).toBe(
      ERRORS.EVENT_NOT_FOUND.errorCode
    );
  });
});
