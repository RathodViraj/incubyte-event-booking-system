import 'dotenv/config';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import prisma from '../../src/config/database';
import { ERRORS } from '../../src/errors';
import { PrismaBookingRepository } from '../../src/modules/bookings/booking.repository';

jest.setTimeout(60000);

describe('POST /api/bookings/:id/cancel & concurrency safety (integration)', () => {
  const testSecret =
    process.env.JWT_SECRET || 'integration-test-jwt-secret-32-chars';

  const createdEventIds: string[] = [];
  const createdUserIds: string[] = [];

  let ownerToken: string;
  let otherUserToken: string;
  let adminToken: string;
  let ownerId: string;

  const uniqueSuffix = () =>
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const futureDate = (daysAhead = 10) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

  async function seedUser(role: 'user' | 'admin') {
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const user = await prisma.user.create({
      data: {
        name: `Cancel Test ${role}`,
        email: `cancel-${role}-${uniqueSuffix()}@example.com`,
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
      eventStart: Date;
      ticketPrice: number;
      availableSeats: number;
    }> = {}
  ) {
    const suffix = uniqueSuffix();
    const event = await prisma.event.create({
      data: {
        eventCode: overrides.eventCode ?? `CNL-EVT-${suffix}`,
        name: overrides.name ?? `Cancelable Event ${suffix}`,
        venue: 'Main Arena',
        category: 'concert',
        eventStart: overrides.eventStart ?? futureDate(),
        ticketPrice: overrides.ticketPrice ?? 50,
        availableSeats: overrides.availableSeats ?? 20,
      },
    });
    createdEventIds.push(event.id);
    return event;
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = testSecret;
    await prisma.$connect();

    const [ownerSeed, otherSeed, adminSeed] = await Promise.all([
      seedUser('user'),
      seedUser('user'),
      seedUser('admin'),
    ]);
    ownerToken = ownerSeed.token;
    ownerId = ownerSeed.user.id;
    otherUserToken = otherSeed.token;
    adminToken = adminSeed.token;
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

  it('allows the booking owner to cancel before event start, updates status to cancelled, and restores seats atomically', async () => {
    const app = createApp();
    const event = await seedEvent({ availableSeats: 10, ticketPrice: 40 });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 4 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.data.booking.id as string;

    const afterBook = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(afterBook?.availableSeats).toBe(6);

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.success).toBe(true);
    expect(cancelRes.body.data.booking).toMatchObject({
      id: bookingId,
      userId: ownerId,
      eventId: event.id,
      tickets: 4,
      totalPrice: 160,
      status: 'cancelled',
      event: {
        id: event.id,
        availableSeats: 10,
      },
    });

    const [persistedBooking, refreshedEvent] = await Promise.all([
      prisma.booking.findUnique({ where: { id: bookingId } }),
      prisma.event.findUnique({ where: { id: event.id } }),
    ]);
    expect(persistedBooking?.status).toBe('cancelled');
    expect(refreshedEvent?.availableSeats).toBe(10);
  });

  it('rejects unauthenticated cancellation, unknown booking IDs, and cancellation by another user (including admin)', async () => {
    const app = createApp();
    const event = await seedEvent({ availableSeats: 10 });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 3 });
    const bookingId = bookRes.body.data.booking.id as string;

    const unauthRes = await request(app).post(
      `/api/bookings/${bookingId}/cancel`
    );
    expect(unauthRes.status).toBe(401);

    const otherUserRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(otherUserRes.status).toBe(403);
    expect(otherUserRes.body.error.code).toBe(
      ERRORS.BOOKING_OWNERSHIP_REQUIRED.errorCode
    );

    const adminNonOwnerRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminNonOwnerRes.status).toBe(403);
    expect(adminNonOwnerRes.body.error.code).toBe(
      ERRORS.BOOKING_OWNERSHIP_REQUIRED.errorCode
    );

    const missingRes = await request(app)
      .post('/api/bookings/11111111-1111-4111-8111-111111111111/cancel')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error.code).toBe(ERRORS.BOOKING_NOT_FOUND.errorCode);

    const [persistedBooking, refreshedEvent] = await Promise.all([
      prisma.booking.findUnique({ where: { id: bookingId } }),
      prisma.event.findUnique({ where: { id: event.id } }),
    ]);
    expect(persistedBooking?.status).toBe('confirmed');
    expect(refreshedEvent?.availableSeats).toBe(7);
  });

  it('rejects cancellation after the event has already started without changing booking or seats', async () => {
    const app = createApp();
    const pastEvent = await seedEvent({
      eventStart: new Date(Date.now() - 60 * 60 * 1000),
      availableSeats: 5,
    });
    const booking = await prisma.booking.create({
      data: {
        userId: ownerId,
        eventId: pastEvent.id,
        tickets: 2,
        totalPrice: 100,
        status: 'confirmed',
      },
    });

    const cancelRes = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(cancelRes.status).toBe(400);
    expect(cancelRes.body.error.code).toBe(
      ERRORS.CANCELLATION_WINDOW_CLOSED.errorCode
    );

    const [persistedBooking, refreshedEvent] = await Promise.all([
      prisma.booking.findUnique({ where: { id: booking.id } }),
      prisma.event.findUnique({ where: { id: pastEvent.id } }),
    ]);
    expect(persistedBooking?.status).toBe('confirmed');
    expect(refreshedEvent?.availableSeats).toBe(5);
  });

  it('rejects repeated cancellation and never double-restores seats under concurrent cancellation attempts', async () => {
    const app = createApp();
    const event = await seedEvent({ availableSeats: 10 });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 5 });
    const bookingId = bookRes.body.data.booking.id as string;

    const concurrentResponses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${ownerToken}`)
      )
    );

    const succeeded = concurrentResponses.filter((r) => r.status === 200);
    const rejected = concurrentResponses.filter((r) => r.status !== 200);

    expect(succeeded).toHaveLength(1);
    expect(rejected).toHaveLength(4);
    for (const failRes of rejected) {
      expect(failRes.status).toBe(409);
      expect(failRes.body.error.code).toBe(
        ERRORS.BOOKING_ALREADY_CANCELLED.errorCode
      );
    }

    const sequentialRepeat = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(sequentialRepeat.status).toBe(409);
    expect(sequentialRepeat.body.error.code).toBe(
      ERRORS.BOOKING_ALREADY_CANCELLED.errorCode
    );

    const refreshedEvent = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(refreshedEvent?.availableSeats).toBe(10);
  });

  it('does not affect other bookings or other events when cancelling one booking', async () => {
    const app = createApp();
    const eventA = await seedEvent({ availableSeats: 12 });
    const eventB = await seedEvent({ availableSeats: 15 });

    const [bookA1, bookA2, bookB] = await Promise.all([
      request(app)
        .post(`/api/events/${eventA.id}/book`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ tickets: 3 }),
      request(app)
        .post(`/api/events/${eventA.id}/book`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ tickets: 2 }),
      request(app)
        .post(`/api/events/${eventB.id}/book`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ tickets: 4 }),
    ]);

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookA1.body.data.booking.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(cancelRes.status).toBe(200);

    const [refreshedEventA, refreshedEventB, otherBookingOnA, bookingOnB] =
      await Promise.all([
        prisma.event.findUnique({ where: { id: eventA.id } }),
        prisma.event.findUnique({ where: { id: eventB.id } }),
        prisma.booking.findUnique({
          where: { id: bookA2.body.data.booking.id },
        }),
        prisma.booking.findUnique({
          where: { id: bookB.body.data.booking.id },
        }),
      ]);

    // eventA started with 12, booked 3 + 2 (down to 7), cancelled 3 -> 10
    expect(refreshedEventA?.availableSeats).toBe(10);
    // eventB untouched by eventA cancellation -> 15 - 4 = 11
    expect(refreshedEventB?.availableSeats).toBe(11);
    expect(otherBookingOnA?.status).toBe('confirmed');
    expect(bookingOnB?.status).toBe('confirmed');
  });

  it('rolls back booking status to confirmed if seat restoration fails mid-transaction', async () => {
    const app = createApp();
    const event = await seedEvent({ availableSeats: 10 });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.data.booking.id as string;

    const failingPrisma = new Proxy(prisma, {
      get(target, prop, receiver) {
        if (prop === '$transaction') {
          return async (
            fn: (tx: unknown) => Promise<unknown>,
            options?: unknown
          ) =>
            target.$transaction(async (tx) => {
              const txProxy = new Proxy(tx as object, {
                get(txTarget, txProp, txReceiver) {
                  if (txProp === 'event') {
                    return {
                      update: async () => {
                        throw new Error('Simulated seat restoration failure');
                      },
                    };
                  }
                  return Reflect.get(txTarget, txProp, txReceiver);
                },
              });
              return fn(txProxy);
            }, options as never);
        }
        return Reflect.get(target, prop, receiver);
      },
    });

    const repo = new PrismaBookingRepository(failingPrisma);
    await expect(
      repo.cancelBookingAtomic({
        bookingId,
        userId: ownerId,
        now: new Date(),
      })
    ).rejects.toThrow('Simulated seat restoration failure');

    const [persistedBooking, refreshedEvent] = await Promise.all([
      prisma.booking.findUnique({ where: { id: bookingId } }),
      prisma.event.findUnique({ where: { id: event.id } }),
    ]);
    expect(persistedBooking?.status).toBe('confirmed');
    expect(refreshedEvent?.availableSeats).toBe(7);
  });
});
