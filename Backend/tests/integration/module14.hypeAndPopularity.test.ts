import 'dotenv/config';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import prisma from '../../src/config/database';
import { ERRORS } from '../../src/errors';

jest.setTimeout(60000);

describe('Module 14: Event Description, Hype System & Booking Popularity (integration)', () => {
  const testSecret =
    process.env.JWT_SECRET || 'integration-test-jwt-secret-32-chars';

  const createdEventIds: string[] = [];
  const createdUserIds: string[] = [];

  let adminToken: string;
  let userAToken: string;
  let userAId: string;
  let userBToken: string;
  let userBId: string;
  let userCToken: string;
  let userCId: string;

  const uniqueSuffix = () =>
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const futureIso = (daysAhead: number) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  async function seedUser(role: 'user' | 'admin') {
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const user = await prisma.user.create({
      data: {
        name: `M14 ${role}`,
        email: `m14-${role}-${uniqueSuffix()}@example.com`,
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

  beforeAll(async () => {
    process.env.JWT_SECRET = testSecret;
    await prisma.$connect();

    const [adminSeed, aSeed, bSeed, cSeed] = await Promise.all([
      seedUser('admin'),
      seedUser('user'),
      seedUser('user'),
      seedUser('user'),
    ]);

    adminToken = adminSeed.token;
    userAToken = aSeed.token;
    userAId = aSeed.user.id;
    userBToken = bSeed.token;
    userBId = bSeed.user.id;
    userCToken = cSeed.token;
    userCId = cSeed.user.id;
  });

  afterAll(async () => {
    if (createdEventIds.length > 0) {
      await prisma.booking.deleteMany({
        where: { eventId: { in: createdEventIds } },
      });
      await prisma.eventHype.deleteMany({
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
      await prisma.eventHype.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds.splice(0) } },
      });
    }
    await prisma.$disconnect();
  });

  it('creates and updates optional event description enforcing the 500-character limit', async () => {
    const app = createApp();
    const validDesc =
      'An unforgettable night of live electronic orchestration.';

    const tooLongRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `M14-LONG-${uniqueSuffix()}`,
        name: 'Too Long Desc Show',
        venue: 'Studio 1',
        category: 'concert',
        eventStart: futureIso(10),
        ticketPrice: 500,
        availableSeats: 50,
        description: 'D'.repeat(501),
      });
    expect(tooLongRes.status).toBe(422);
    expect(tooLongRes.body.error.code).toBe(ERRORS.VALIDATION_ERROR.errorCode);

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `M14-DESC-${uniqueSuffix()}`,
        name: 'Editorial Sound Stage',
        venue: 'Main Pavilion',
        category: 'concert',
        eventStart: futureIso(10),
        ticketPrice: 500,
        availableSeats: 50,
        description: validDesc,
      });
    expect(createRes.status).toBe(201);
    const created = createRes.body.data.event;
    createdEventIds.push(created.id);
    expect(created.description).toBe(validDesc);

    const detailRes = await request(app)
      .get(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.event.description).toBe(validDesc);
    expect(detailRes.body.data.event.hypeCount).toBe(0);
    expect(detailRes.body.data.event.bookingPercentage).toBe(0);

    const badUpdateRes = await request(app)
      .put(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ description: 'Z'.repeat(501) });
    expect(badUpdateRes.status).toBe(422);

    const updatedDesc = 'Updated showcase notes with guest conductor.';
    const okUpdateRes = await request(app)
      .put(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ description: updatedDesc });
    expect(okUpdateRes.status).toBe(200);
    expect(okUpdateRes.body.data.event.description).toBe(updatedDesc);
  });

  it('prevents duplicate hype per user, blocks hyping past events, and isolates own hyped events', async () => {
    const app = createApp();

    const upcomingRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `M14-HYPE-${uniqueSuffix()}`,
        name: 'Hype Target Festival',
        venue: 'Open Lawn',
        category: 'festival',
        eventStart: futureIso(14),
        ticketPrice: 750,
        availableSeats: 100,
      });
    expect(upcomingRes.status).toBe(201);
    const upcomingId = upcomingRes.body.data.event.id as string;
    createdEventIds.push(upcomingId);

    const unauthRes = await request(app).post(`/api/events/${upcomingId}/hype`);
    expect(unauthRes.status).toBe(401);

    // Admin accounts cannot hype events (403 FORBIDDEN)
    const adminHypeRes = await request(app)
      .post(`/api/events/${upcomingId}/hype`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminHypeRes.status).toBe(403);
    expect(adminHypeRes.body.error.code).toBe(ERRORS.FORBIDDEN.errorCode);

    const adminMyHypedRes = await request(app)
      .get('/api/events/hyped/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminMyHypedRes.status).toBe(403);
    expect(adminMyHypedRes.body.error.code).toBe(ERRORS.FORBIDDEN.errorCode);

    const hypeA1 = await request(app)
      .post(`/api/events/${upcomingId}/hype`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(hypeA1.status).toBe(201);
    expect(hypeA1.body.data.hypeCount).toBe(1);
    expect(hypeA1.body.data.hasHyped).toBe(true);

    // Same user duplicate hype must be rejected with 409 EVENT_ALREADY_HYPED
    const hypeA2 = await request(app)
      .post(`/api/events/${upcomingId}/hype`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(hypeA2.status).toBe(409);
    expect(hypeA2.body.error.code).toBe(ERRORS.EVENT_ALREADY_HYPED.errorCode);

    // Different user can hype the same event
    const hypeB = await request(app)
      .post(`/api/events/${upcomingId}/hype`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(hypeB.status).toBe(201);
    expect(hypeB.body.data.hypeCount).toBe(2);

    // Check details as User A vs User C
    const detailsA = await request(app)
      .get(`/api/events/${upcomingId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(detailsA.body.data.event.hypeCount).toBe(2);
    expect(detailsA.body.data.event.hasHyped).toBe(true);

    const detailsC = await request(app)
      .get(`/api/events/${upcomingId}`)
      .set('Authorization', `Bearer ${userCToken}`);
    expect(detailsC.body.data.event.hypeCount).toBe(2);
    expect(detailsC.body.data.event.hasHyped).toBe(false);

    // User C has 0 hyped events; User A sees only own hyped events
    const myHypedA = await request(app)
      .get('/api/events/hyped/me')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(myHypedA.status).toBe(200);
    expect(
      myHypedA.body.data.events.some((e: { id: string }) => e.id === upcomingId)
    ).toBe(true);

    const myHypedC = await request(app)
      .get('/api/events/hyped/me')
      .set('Authorization', `Bearer ${userCToken}`);
    expect(myHypedC.status).toBe(200);
    expect(
      myHypedC.body.data.events.some((e: { id: string }) => e.id === upcomingId)
    ).toBe(false);

    // Prevent user from fetching another user's hyped events
    const peekRes = await request(app)
      .get(`/api/events/users/${userAId}/hyped`)
      .set('Authorization', `Bearer ${userCToken}`);
    expect(peekRes.status).toBe(403);
    expect(peekRes.body.error.code).toBe(ERRORS.FORBIDDEN.errorCode);

    // Past / already-started events cannot be hyped
    const pastEvent = await prisma.event.create({
      data: {
        eventCode: `M14-PAST-${uniqueSuffix()}`,
        name: 'Already Started Concert',
        venue: 'Old Theater',
        category: 'concert',
        eventStart: new Date(Date.now() - 60 * 60 * 1000),
        ticketPrice: 200,
        availableSeats: 20,
      },
    });
    createdEventIds.push(pastEvent.id);

    const pastHypeRes = await request(app)
      .post(`/api/events/${pastEvent.id}/hype`)
      .set('Authorization', `Bearer ${userCToken}`);
    expect(pastHypeRes.status).toBe(400);
    expect(pastHypeRes.body.error.code).toBe(
      ERRORS.EVENT_ALREADY_STARTED.errorCode
    );
  });

  it('ranks upcoming events by most hyped across 24h, 3d, and 7d intervals excluding older hypes', async () => {
    const app = createApp();
    const tag = `RANK-${uniqueSuffix()}`;

    const createTaggedEvent = async (label: string, daysAhead: number) => {
      const ev = await prisma.event.create({
        data: {
          eventCode: `${tag}-${label}`,
          name: `${tag} ${label}`,
          venue: 'Arena X',
          category: tag,
          eventStart: new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000),
          ticketPrice: 500,
          availableSeats: 100,
          ticketClasses: {
            create: { name: 'Standard', price: 500, availableSeats: 100 },
          },
        },
      });
      createdEventIds.push(ev.id);
      return ev;
    };

    const [evt24h, evt3d, evt7d] = await Promise.all([
      createTaggedEvent('Fresh24h', 25),
      createTaggedEvent('Mid3d', 20),
      createTaggedEvent('Week7d', 15),
    ]);

    const hoursAgo = (h: number) => new Date(Date.now() - h * 60 * 60 * 1000);
    const daysAgo = (d: number) =>
      new Date(Date.now() - d * 24 * 60 * 60 * 1000);

    // evt24h: 1 hype 6h ago -> counts: 24h=1, 3d=1, 7d=1 (total=1)
    await prisma.eventHype.create({
      data: { eventId: evt24h.id, userId: userAId, createdAt: hoursAgo(6) },
    });

    // evt3d: 2 hypes 2 days ago + 1 old hype 12 days ago -> counts: 24h=0, 3d=2, 7d=2 (total=3)
    await prisma.eventHype.createMany({
      data: [
        { eventId: evt3d.id, userId: userAId, createdAt: daysAgo(2) },
        { eventId: evt3d.id, userId: userBId, createdAt: daysAgo(2) },
        { eventId: evt3d.id, userId: userCId, createdAt: daysAgo(12) },
      ],
    });

    // evt7d: 3 hypes 5 days ago -> counts: 24h=0, 3d=0, 7d=3 (total=3)
    await prisma.eventHype.createMany({
      data: [
        { eventId: evt7d.id, userId: userAId, createdAt: daysAgo(5) },
        { eventId: evt7d.id, userId: userBId, createdAt: daysAgo(5) },
        { eventId: evt7d.id, userId: userCId, createdAt: daysAgo(5) },
      ],
    });

    // 24h interval: evt24h must rank #1 ahead of evt3d and evt7d
    const res24h = await request(app)
      .get(
        `/api/events/search?category=${encodeURIComponent(tag)}&sortBy=most_hyped&hypeInterval=24h`
      )
      .set('Authorization', `Bearer ${userAToken}`);
    expect(res24h.status).toBe(200);
    expect(res24h.body.data.events.map((e: { id: string }) => e.id)).toEqual([
      evt24h.id,
      evt7d.id,
      evt3d.id,
    ]);
    expect(res24h.body.data.events[0].intervalHypeCount).toBe(1);
    expect(res24h.body.data.events[0].hypeCount).toBe(1);

    // 3d interval: evt3d (2) > evt24h (1) > evt7d (0)
    const res3d = await request(app)
      .get(
        `/api/events/search?category=${encodeURIComponent(tag)}&sortBy=most_hyped&hypeInterval=3d`
      )
      .set('Authorization', `Bearer ${userAToken}`);
    expect(res3d.status).toBe(200);
    expect(res3d.body.data.events.map((e: { id: string }) => e.id)).toEqual([
      evt3d.id,
      evt24h.id,
      evt7d.id,
    ]);
    expect(res3d.body.data.events[0].intervalHypeCount).toBe(2);
    expect(res3d.body.data.events[0].hypeCount).toBe(3);

    // 7d interval: evt7d (3) > evt3d (2) > evt24h (1)
    const res7d = await request(app)
      .get(
        `/api/events/search?category=${encodeURIComponent(tag)}&sortBy=most_hyped&hypeInterval=7d`
      )
      .set('Authorization', `Bearer ${userAToken}`);
    expect(res7d.status).toBe(200);
    expect(res7d.body.data.events.map((e: { id: string }) => e.id)).toEqual([
      evt7d.id,
      evt3d.id,
      evt24h.id,
    ]);
    expect(res7d.body.data.events[0].intervalHypeCount).toBe(3);
  });

  it('calculates overall bookingPercentage across all ticket classes and updates after bookings and cancellations', async () => {
    const app = createApp();

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `M14-PCT-${uniqueSuffix()}`,
        name: 'Multi Class Popularity Arena',
        venue: 'Grand Arena',
        category: 'concert',
        eventStart: futureIso(12),
        gstRate: 18,
        ticketClasses: [
          { name: 'VIP', price: 2000, availableSeats: 20 },
          { name: 'Gold', price: 1000, availableSeats: 30 },
          { name: 'Silver', price: 500, availableSeats: 50 },
        ],
      });
    expect(createRes.status).toBe(201);
    const created = createRes.body.data.event;
    createdEventIds.push(created.id);

    expect(created.totalCapacity).toBe(100);
    expect(created.bookedTickets).toBe(0);
    expect(created.bookingPercentage).toBe(0);

    const vipId = created.ticketClasses.find(
      (c: { name: string }) => c.name === 'VIP'
    ).id;
    const goldId = created.ticketClasses.find(
      (c: { name: string }) => c.name === 'Gold'
    ).id;
    const silverId = created.ticketClasses.find(
      (c: { name: string }) => c.name === 'Silver'
    ).id;

    // Book 50 tickets total (10 VIP + 40 Silver across separate bookings) -> 50%
    for (const reqBody of [
      { tickets: 10, ticketClassId: vipId },
      { tickets: 10, ticketClassId: silverId },
      { tickets: 10, ticketClassId: silverId },
      { tickets: 10, ticketClassId: silverId },
      { tickets: 10, ticketClassId: silverId },
    ]) {
      const bRes = await request(app)
        .post(`/api/events/${created.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send(reqBody);
      expect(bRes.status).toBe(201);
    }

    const detail50 = await request(app)
      .get(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(detail50.status).toBe(200);
    expect(detail50.body.data.event.bookedTickets).toBe(50);
    expect(detail50.body.data.event.totalCapacity).toBe(100);
    expect(detail50.body.data.event.bookingPercentage).toBe(50);

    // Book 40 more tickets (10 VIP + 30 Gold) -> 90%
    const cancellableBookingIds: string[] = [];
    for (const reqBody of [
      { tickets: 10, ticketClassId: vipId },
      { tickets: 10, ticketClassId: goldId },
      { tickets: 10, ticketClassId: goldId },
      { tickets: 10, ticketClassId: goldId },
    ]) {
      const bRes = await request(app)
        .post(`/api/events/${created.id}/book`)
        .set('Authorization', `Bearer ${userBToken}`)
        .send(reqBody);
      expect(bRes.status).toBe(201);
      cancellableBookingIds.push(bRes.body.data.booking.id);
    }

    const detail90 = await request(app)
      .get(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(detail90.body.data.event.bookedTickets).toBe(90);
    expect(detail90.body.data.event.totalCapacity).toBe(100);
    expect(detail90.body.data.event.bookingPercentage).toBe(90);

    // Cancel one 10-ticket booking -> drops back to 80%
    const cancelRes = await request(app)
      .post(`/api/bookings/${cancellableBookingIds[0]}/cancel`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(cancelRes.status).toBe(200);

    const detail80 = await request(app)
      .get(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(detail80.body.data.event.bookedTickets).toBe(80);
    expect(detail80.body.data.event.totalCapacity).toBe(100);
    expect(detail80.body.data.event.bookingPercentage).toBe(80);
  });
});
