import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { ERRORS } from '../../src/errors';
import { BookingController } from '../../src/modules/bookings/booking.controller';
import { IBookingRepository } from '../../src/modules/bookings/booking.repository';
import { BookingService } from '../../src/modules/bookings/booking.service';
import { BookingWithEventEntity } from '../../src/modules/bookings/booking.types';

describe('Booking routes, auth protection, validation & error responses (unit)', () => {
  const testSecret = 'unit-test-jwt-secret-at-least-32-chars';
  const userId = '11111111-1111-4111-8111-111111111111';
  const eventId = '22222222-2222-4222-8222-222222222222';
  const bookingId = '33333333-3333-4333-8333-333333333333';
  const fixedNow = new Date('2026-12-11T12:00:00.000Z');
  const futureDate = new Date('2027-02-01T18:00:00.000Z');

  let mockBookingRepository: jest.Mocked<IBookingRepository>;
  let userToken: string;
  let adminToken: string;

  const sampleBooking: BookingWithEventEntity = {
    id: bookingId,
    userId,
    eventId,
    ticketClassId: '44444444-4444-4444-8444-444444444444',
    ticketClassName: 'General',
    tickets: 2,
    unitPrice: 50,
    baseAmount: 100,
    gstRate: 18,
    gstAmount: 18,
    totalPrice: 118,
    currency: 'INR',
    status: 'confirmed',
    checkInStatus: 'not_checked_in',
    checkedInAt: null,
    checkedInBy: null,
    bookedAt: fixedNow,
    updatedAt: fixedNow,
    event: {
      id: eventId,
      eventCode: 'LIVE-2027',
      name: 'Live Concert',
      venue: 'Arena',
      category: 'concert',
      eventStart: futureDate,
      googleMapsUrl: 'https://maps.google.com/?q=Arena',
      gstRate: 18,
      currency: 'INR',
      ticketPrice: 50,
      availableSeats: 48,
    },
  };

  function buildTestApp() {
    const service = new BookingService(mockBookingRepository, () => fixedNow);
    const controller = new BookingController(service);
    return createApp({
      bookingController: controller,
    });
  }

  beforeEach(() => {
    process.env.JWT_SECRET = testSecret;
    userToken = jwt.sign(
      { sub: userId, email: 'user@example.com', role: 'user' },
      testSecret,
      { expiresIn: '1h' }
    );
    adminToken = jwt.sign(
      {
        sub: '99999999-9999-4999-8999-999999999999',
        email: 'admin@example.com',
        role: 'admin',
      },
      testSecret,
      { expiresIn: '1h' }
    );

    mockBookingRepository = {
      createBookingAtomic: jest.fn(),
      cancelBookingAtomic: jest.fn(),
      findByUserId: jest.fn(),
      findByIdWithEvent: jest.fn(),
    };
  });

  it('rejects unauthenticated requests to booking endpoints with 401 NO_TOKEN_PROVIDED', async () => {
    const app = buildTestApp();

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(401);
    expect(bookRes.body.error.code).toBe(ERRORS.NO_TOKEN_PROVIDED.errorCode);

    const meRes = await request(app).get('/api/bookings/me');
    expect(meRes.status).toBe(401);
    expect(meRes.body.error.code).toBe(ERRORS.NO_TOKEN_PROVIDED.errorCode);
  });

  it('prevents admin accounts from booking tickets with 403 FORBIDDEN', async () => {
    const app = buildTestApp();

    const res = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe(ERRORS.FORBIDDEN.errorCode);
    expect(mockBookingRepository.createBookingAtomic).not.toHaveBeenCalled();
  });

  it('rejects invalid event IDs and invalid ticket counts with 422 VALIDATION_ERROR', async () => {
    const app = buildTestApp();

    const badParamRes = await request(app)
      .post('/api/events/not-a-uuid/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(badParamRes.status).toBe(422);
    expect(badParamRes.body.error.code).toBe(ERRORS.VALIDATION_ERROR.errorCode);

    for (const invalidBody of [
      { tickets: 0 },
      { tickets: -2 },
      { tickets: 11 },
      { tickets: 1.5 },
      { tickets: '2' },
      {},
    ]) {
      const res = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(invalidBody);
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe(ERRORS.VALIDATION_ERROR.errorCode);
    }

    expect(mockBookingRepository.createBookingAtomic).not.toHaveBeenCalled();
  });

  it('books tickets for an authenticated user and returns 201 with booking record', async () => {
    const app = buildTestApp();
    mockBookingRepository.createBookingAtomic.mockResolvedValue(sampleBooking);

    const res = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.booking).toMatchObject({
      id: bookingId,
      userId,
      eventId,
      ticketClassId: '44444444-4444-4444-8444-444444444444',
      ticketClassName: 'General',
      tickets: 2,
      unitPrice: 50,
      baseAmount: 100,
      gstRate: 18,
      gstAmount: 18,
      totalPrice: 118,
      currency: 'INR',
      status: 'confirmed',
      event: {
        id: eventId,
        eventCode: 'LIVE-2027',
        availableSeats: 48,
      },
    });
    expect(mockBookingRepository.createBookingAtomic).toHaveBeenCalledWith({
      userId,
      eventId,
      tickets: 2,
      now: fixedNow,
    });
  });

  it('maps booking domain errors through errorHandler consistently', async () => {
    const app = buildTestApp();

    const cases = [
      { err: ERRORS.EVENT_NOT_FOUND, status: 404 },
      { err: ERRORS.EVENT_ALREADY_STARTED, status: 400 },
      { err: ERRORS.EVENT_SOLD_OUT, status: 409 },
      { err: ERRORS.INSUFFICIENT_SEATS, status: 409 },
    ];

    for (const testCase of cases) {
      mockBookingRepository.createBookingAtomic.mockRejectedValueOnce(
        testCase.err
      );
      const res = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(testCase.status);
      expect(res.body).toEqual({
        success: false,
        error: {
          code: testCase.err.errorCode,
          message: testCase.err.message,
        },
      });
    }
  });

  it('returns only the authenticated user bookings from GET /api/bookings/me', async () => {
    const app = buildTestApp();
    mockBookingRepository.findByUserId.mockResolvedValue([sampleBooking]);

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.bookings).toHaveLength(1);
    expect(res.body.data.bookings[0].id).toBe(bookingId);
    expect(mockBookingRepository.findByUserId).toHaveBeenCalledWith(userId);
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('rejects unauthenticated cancellation requests with 401 NO_TOKEN_PROVIDED', async () => {
      const app = buildTestApp();

      const res = await request(app).post(`/api/bookings/${bookingId}/cancel`);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe(ERRORS.NO_TOKEN_PROVIDED.errorCode);
    });

    it('rejects invalid booking ID params with 422 VALIDATION_ERROR', async () => {
      const app = buildTestApp();

      const res = await request(app)
        .post('/api/bookings/not-a-uuid/cancel')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe(ERRORS.VALIDATION_ERROR.errorCode);
      expect(mockBookingRepository.cancelBookingAtomic).not.toHaveBeenCalled();
    });

    it('cancels a booking for the authenticated owner and returns 200 with updated booking', async () => {
      const app = buildTestApp();
      const cancelledBooking: BookingWithEventEntity = {
        ...sampleBooking,
        status: 'cancelled',
        event: {
          ...sampleBooking.event,
          availableSeats: 50,
        },
      };
      mockBookingRepository.cancelBookingAtomic.mockResolvedValue(
        cancelledBooking
      );

      const res = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.booking).toMatchObject({
        id: bookingId,
        status: 'cancelled',
        event: {
          availableSeats: 50,
        },
      });
      expect(mockBookingRepository.cancelBookingAtomic).toHaveBeenCalledWith({
        bookingId,
        userId,
        now: fixedNow,
      });
    });

    it('maps cancellation domain errors consistently through errorHandler', async () => {
      const app = buildTestApp();

      const cases = [
        { err: ERRORS.BOOKING_NOT_FOUND, status: 404 },
        { err: ERRORS.BOOKING_OWNERSHIP_REQUIRED, status: 403 },
        { err: ERRORS.BOOKING_ALREADY_CANCELLED, status: 409 },
        { err: ERRORS.CANCELLATION_WINDOW_CLOSED, status: 400 },
      ];

      for (const testCase of cases) {
        mockBookingRepository.cancelBookingAtomic.mockRejectedValueOnce(
          testCase.err
        );
        const res = await request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${userToken}`);

        expect(res.status).toBe(testCase.status);
        expect(res.body).toEqual({
          success: false,
          error: {
            code: testCase.err.errorCode,
            message: testCase.err.message,
          },
        });
      }
    });
  });
});
