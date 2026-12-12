import 'dotenv/config';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import prisma from '../../src/config/database';
import { ERRORS } from '../../src/errors';

jest.setTimeout(60000);

describe('Bookings API endpoints, transactions & concurrency (integration)', () => {
  const testSecret =
    process.env.JWT_SECRET || 'integration-test-jwt-secret-32-chars';

  const createdEventIds: string[] = [];
  const createdUserIds: string[] = [];

  let adminToken: string;
  let userAToken: string;
  let userBToken: string;
  let userAId: string;
  let userBId: string;

  const uniqueSuffix = () =>
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const futureDate = (daysAhead = 10) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

  async function seedUser(role: 'user' | 'admin') {
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const user = await prisma.user.create({
      data: {
        name: `Booking Test ${role}`,
        email: `bk-${role}-${uniqueSuffix()}@example.com`,
        passwordHash,
        role,
      },
    });
    createdUserIds.push(user.id);
    const token = jwt.sign(
      { sub: user.id, email: user.email, role: user.role },
      testSecret,
      { expiresIn: '1h' }
    );
    return { user, token };
  }

  async function seedEvent(
    overrides: Partial<{
      eventCode: string;
      name: string;
      venue: string;
      category: string;
      eventStart: Date;
      ticketPrice: number;
      availableSeats: number;
    }> = {}
  ) {
    const suffix = uniqueSuffix();
    const event = await prisma.event.create({
      data: {
        eventCode: overrides.eventCode ?? `BK-EVT-${suffix}`,
        name: overrides.name ?? `Booking Event ${suffix}`,
        venue: overrides.venue ?? 'Main Arena',
        category: overrides.category ?? 'concert',
        eventStart: overrides.eventStart ?? futureDate(),
        ticketPrice: overrides.ticketPrice ?? 49.99,
        availableSeats: overrides.availableSeats ?? 100,
      },
    });
    createdEventIds.push(event.id);
    return event;
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = testSecret;
    await prisma.$connect();

    const [adminSeed, userASeed, userBSeed] = await Promise.all([
      seedUser('admin'),
      seedUser('user'),
      seedUser('user'),
    ]);
    adminToken = adminSeed.token;
    userAToken = userASeed.token;
    userBToken = userBSeed.token;
    userAId = userASeed.user.id;
    userBId = userBSeed.user.id;
  });

  afterAll(async () => {
    if (createdEventIds.length > 0) {
      await prisma.booking.deleteMany({
        where: { eventId: { in: createdEventIds } },
      });
      await prisma.event.deleteMany({
        where: { id: { in: createdEventIds.splice(0) } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.booking.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds.splice(0) } },
      });
    }
    await prisma.$disconnect();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, persists booking with exact snapshotted totalPrice, and decrements seats', async () => {
      const app = createApp();
      const event = await seedEvent({
        ticketPrice: 19.99,
        availableSeats: 10,
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const booking = res.body.data.booking;
      expect(booking).toMatchObject({
        userId: userAId,
        eventId: event.id,
        tickets: 3,
        totalPrice: 59.97,
        status: 'confirmed',
        event: {
          id: event.id,
          eventCode: event.eventCode,
          availableSeats: 7,
        },
      });
      expect(typeof booking.bookedAt).toBe('string');

      const refreshedEvent = await prisma.event.findUnique({
        where: { id: event.id },
      });
      expect(refreshedEvent?.availableSeats).toBe(7);

      const persistedBooking = await prisma.booking.findUnique({
        where: { id: booking.id },
      });
      expect(persistedBooking).not.toBeNull();
      expect(Number(persistedBooking?.totalPrice)).toBe(59.97);
      expect(persistedBooking?.status).toBe('confirmed');
    });

    it('allows booking the exact number of remaining available seats (boundary)', async () => {
      const app = createApp();
      const event = await seedEvent({
        ticketPrice: 25,
        availableSeats: 4,
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 4 });

      expect(res.status).toBe(201);
      expect(res.body.data.booking.tickets).toBe(4);
      expect(res.body.data.booking.totalPrice).toBe(100);
      expect(res.body.data.booking.event.availableSeats).toBe(0);

      const refreshedEvent = await prisma.event.findUnique({
        where: { id: event.id },
      });
      expect(refreshedEvent?.availableSeats).toBe(0);
    });

    it('preserves historical booking totalPrice when event ticketPrice is updated later', async () => {
      const app = createApp();
      const event = await seedEvent({
        ticketPrice: 50,
        availableSeats: 20,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 2 });
      expect(bookRes.status).toBe(201);
      const bookingId = bookRes.body.data.booking.id as string;

      const updateRes = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 120 });
      expect(updateRes.status).toBe(200);

      const stored = await prisma.booking.findUnique({
        where: { id: bookingId },
      });
      expect(Number(stored?.totalPrice)).toBe(100);
    });

    it('rejects unauthenticated requests and invalid ticket counts without changing available seats', async () => {
      const app = createApp();
      const event = await seedEvent({ availableSeats: 15 });

      const unauthRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .send({ tickets: 2 });
      expect(unauthRes.status).toBe(401);

      for (const invalidBody of [
        { tickets: 0 },
        { tickets: -1 },
        { tickets: 11 },
        { tickets: 2.5 },
        { tickets: '2' },
        {},
      ]) {
        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userAToken}`)
          .send(invalidBody);
        expect(res.status).toBe(422);
        expect(res.body.error.code).toBe(ERRORS.VALIDATION_ERROR.errorCode);
      }

      const refreshedEvent = await prisma.event.findUnique({
        where: { id: event.id },
      });
      expect(refreshedEvent?.availableSeats).toBe(15);
    });

    it('rejects booking when requested tickets exceed available seats or event is sold out', async () => {
      const app = createApp();
      const limitedEvent = await seedEvent({ availableSeats: 3 });
      const soldOutEvent = await seedEvent({ availableSeats: 0 });

      const exceedRes = await request(app)
        .post(`/api/events/${limitedEvent.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 4 });
      expect(exceedRes.status).toBe(409);
      expect(exceedRes.body.error.code).toBe(
        ERRORS.INSUFFICIENT_SEATS.errorCode
      );

      const refreshedLimited = await prisma.event.findUnique({
        where: { id: limitedEvent.id },
      });
      expect(refreshedLimited?.availableSeats).toBe(3);

      const soldOutRes = await request(app)
        .post(`/api/events/${soldOutEvent.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 1 });
      expect(soldOutRes.status).toBe(409);
      expect(soldOutRes.body.error.code).toBe(ERRORS.EVENT_SOLD_OUT.errorCode);
    });

    it('rejects booking for past/already-started events and unknown event IDs', async () => {
      const app = createApp();
      const pastEvent = await seedEvent({
        eventStart: new Date(Date.now() - 60 * 60 * 1000),
        availableSeats: 20,
      });

      const pastRes = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 2 });
      expect(pastRes.status).toBe(400);
      expect(pastRes.body.error.code).toBe(
        ERRORS.EVENT_ALREADY_STARTED.errorCode
      );

      const refreshedPast = await prisma.event.findUnique({
        where: { id: pastEvent.id },
      });
      expect(refreshedPast?.availableSeats).toBe(20);

      const missingRes = await request(app)
        .post('/api/events/11111111-1111-4111-8111-111111111111/book')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 1 });
      expect(missingRes.status).toBe(404);
      expect(missingRes.body.error.code).toBe(ERRORS.EVENT_NOT_FOUND.errorCode);
    });

    it('rolls back seat decrement when booking insertion fails inside the transaction', async () => {
      const app = createApp();
      const event = await seedEvent({ availableSeats: 10 });
      const ghostToken = jwt.sign(
        {
          sub: '99999999-9999-4999-8999-999999999999',
          email: 'ghost@example.com',
          role: 'user',
        },
        testSecret,
        { expiresIn: '1h' }
      );

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${ghostToken}`)
        .send({ tickets: 4 });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe(ERRORS.USER_NOT_FOUND.errorCode);

      const refreshedEvent = await prisma.event.findUnique({
        where: { id: event.id },
      });
      expect(refreshedEvent?.availableSeats).toBe(10);
    });

    it('prevents overselling under concurrent booking requests', async () => {
      const app = createApp();
      const event = await seedEvent({
        ticketPrice: 30,
        availableSeats: 5,
      });

      const tokens = [
        userAToken,
        userBToken,
        userAToken,
        userBToken,
        userAToken,
      ];

      const responses = await Promise.all(
        tokens.map((token) =>
          request(app)
            .post(`/api/events/${event.id}/book`)
            .set('Authorization', `Bearer ${token}`)
            .send({ tickets: 2 })
        )
      );

      const succeeded = responses.filter((r) => r.status === 201);
      const failed = responses.filter((r) => r.status !== 201);

      expect(succeeded).toHaveLength(2);
      expect(failed).toHaveLength(3);
      for (const failRes of failed) {
        expect(failRes.status).toBe(409);
        expect([
          ERRORS.INSUFFICIENT_SEATS.errorCode,
          ERRORS.EVENT_SOLD_OUT.errorCode,
        ]).toContain(failRes.body.error.code);
      }

      const refreshedEvent = await prisma.event.findUnique({
        where: { id: event.id },
      });
      expect(refreshedEvent?.availableSeats).toBe(1);

      const bookingsForEvent = await prisma.booking.findMany({
        where: { eventId: event.id, status: 'confirmed' },
      });
      const totalBookedTickets = bookingsForEvent.reduce(
        (sum, b) => sum + b.tickets,
        0
      );
      expect(totalBookedTickets).toBe(4);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns an empty list for a user with no bookings', async () => {
      const app = createApp();
      const freshUser = await seedUser('user');

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${freshUser.token}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        data: { bookings: [], receivedTicketGroups: [] },
      });
    });

    it('returns only the logged-in user bookings with event details, excluding other users', async () => {
      const app = createApp();
      const isolatedUserA = await seedUser('user');
      const isolatedUserB = await seedUser('user');

      const event1 = await seedEvent({
        name: 'First Show',
        ticketPrice: 40,
        availableSeats: 20,
      });
      const event2 = await seedEvent({
        name: 'Second Show',
        ticketPrice: 60,
        availableSeats: 20,
      });

      await request(app)
        .post(`/api/events/${event1.id}/book`)
        .set('Authorization', `Bearer ${isolatedUserA.token}`)
        .send({ tickets: 1 });
      await request(app)
        .post(`/api/events/${event2.id}/book`)
        .set('Authorization', `Bearer ${isolatedUserA.token}`)
        .send({ tickets: 2 });
      await request(app)
        .post(`/api/events/${event1.id}/book`)
        .set('Authorization', `Bearer ${isolatedUserB.token}`)
        .send({ tickets: 3 });

      const resA = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${isolatedUserA.token}`);
      expect(resA.status).toBe(200);
      const bookingsA = resA.body.data.bookings as Array<{
        userId: string;
        eventId: string;
        tickets: number;
        totalPrice: number;
        event: { name: string };
      }>;
      expect(bookingsA).toHaveLength(2);
      expect(bookingsA.every((b) => b.userId === isolatedUserA.user.id)).toBe(
        true
      );
      expect(bookingsA[0].event.name).toBe('Second Show');
      expect(bookingsA[1].event.name).toBe('First Show');
      expect(userBId).not.toBe(isolatedUserA.user.id);

      const resB = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${isolatedUserB.token}`);
      expect(resB.status).toBe(200);
      expect(resB.body.data.bookings).toHaveLength(1);
      expect(resB.body.data.bookings[0].userId).toBe(isolatedUserB.user.id);
      expect(resB.body.data.bookings[0].tickets).toBe(3);
    });
  });
});
