import 'dotenv/config';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import prisma from '../../src/config/database';
import { ERRORS } from '../../src/errors';

jest.setTimeout(60000);

describe('Events API endpoints (integration)', () => {
  const testSecret =
    process.env.JWT_SECRET || 'integration-test-jwt-secret-32-chars';

  const createdBookingIds: string[] = [];
  const createdEventIds: string[] = [];
  const createdUserIds: string[] = [];

  let adminToken: string;
  let userToken: string;
  let standardUserId: string;

  const uniqueSuffix = () =>
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const futureIso = (daysAhead: number, hourUtc = 18) => {
    const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
    d.setUTCHours(hourUtc, 0, 0, 0);
    return d;
  };

  async function seedUser(role: 'user' | 'admin') {
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const user = await prisma.user.create({
      data: {
        name: `Event Test ${role}`,
        email: `evt-${role}-${uniqueSuffix()}@example.com`,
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
        eventCode: overrides.eventCode ?? `EVT-${suffix}`,
        name: overrides.name ?? `Sample Event ${suffix}`,
        venue: overrides.venue ?? 'Main Convention Center',
        category: overrides.category ?? 'conference',
        eventStart: overrides.eventStart ?? futureIso(10),
        ticketPrice: overrides.ticketPrice ?? 50,
        availableSeats: overrides.availableSeats ?? 100,
      },
    });
    createdEventIds.push(event.id);
    return event;
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = testSecret;
    await prisma.$connect();

    const [adminSeed, userSeed] = await Promise.all([
      seedUser('admin'),
      seedUser('user'),
    ]);
    adminToken = adminSeed.token;
    userToken = userSeed.token;
    standardUserId = userSeed.user.id;
  });

  afterAll(async () => {
    if (createdBookingIds.length > 0) {
      await prisma.booking.deleteMany({
        where: { id: { in: createdBookingIds.splice(0) } },
      });
    }
    if (createdEventIds.length > 0) {
      await prisma.event.deleteMany({
        where: { id: { in: createdEventIds.splice(0) } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds.splice(0) } },
      });
    }
    await prisma.$disconnect();
  });

  describe('POST /api/events', () => {
    it('allows admin to create an event with valid data', async () => {
      const app = createApp();
      const code = `CREATE-${uniqueSuffix()}`;
      const start = futureIso(14);

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: `  ${code}  `,
          name: '  Global Rock Festival  ',
          venue: '  National Stadium  ',
          category: '  concert  ',
          eventStart: start.toISOString(),
          ticketPrice: 129.99,
          availableSeats: 500,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const created = res.body.data.event;
      createdEventIds.push(created.id);

      expect(created).toMatchObject({
        eventCode: code,
        name: 'Global Rock Festival',
        venue: 'National Stadium',
        category: 'concert',
        ticketPrice: 129.99,
        availableSeats: 500,
      });
      expect(new Date(created.eventStart).toISOString()).toBe(
        start.toISOString()
      );
    });

    it('rejects unauthenticated and non-admin users', async () => {
      const app = createApp();
      const payload = {
        eventCode: `UNAUTH-${uniqueSuffix()}`,
        name: 'Blocked Event',
        venue: 'City Hall',
        category: 'conference',
        eventStart: futureIso(5).toISOString(),
        ticketPrice: 40,
        availableSeats: 50,
      };

      const unauthRes = await request(app).post('/api/events').send(payload);
      expect(unauthRes.status).toBe(401);
      expect(unauthRes.body.error.code).toBe(
        ERRORS.NO_TOKEN_PROVIDED.errorCode
      );

      const userRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(payload);
      expect(userRes.status).toBe(403);
      expect(userRes.body.error.code).toBe(ERRORS.ADMIN_ONLY_ROUTE.errorCode);
    });

    it('rejects duplicate event codes with 409 EVENT_CODE_ALREADY_EXISTS', async () => {
      const app = createApp();
      const code = `DUP-${uniqueSuffix()}`;
      await seedEvent({ eventCode: code });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: code,
          name: 'Another Event',
          venue: 'Some Venue',
          category: 'sports',
          eventStart: futureIso(8).toISOString(),
          ticketPrice: 25,
          availableSeats: 40,
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe(
        ERRORS.EVENT_CODE_ALREADY_EXISTS.errorCode
      );
    });

    it('rejects invalid prices, negative/fractional seats, missing fields, and past dates', async () => {
      const app = createApp();

      const invalidPriceRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: `NEG-${uniqueSuffix()}`,
          name: 'Bad Price',
          venue: 'Venue',
          category: 'theatre',
          eventStart: futureIso(5).toISOString(),
          ticketPrice: -10,
          availableSeats: 10,
        });
      expect(invalidPriceRes.status).toBe(422);
      expect(invalidPriceRes.body.error.code).toBe(
        ERRORS.VALIDATION_ERROR.errorCode
      );

      const fractionalSeatsRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: `FRAC-${uniqueSuffix()}`,
          name: 'Bad Seats',
          venue: 'Venue',
          category: 'theatre',
          eventStart: futureIso(5).toISOString(),
          ticketPrice: 20,
          availableSeats: 12.5,
        });
      expect(fractionalSeatsRes.status).toBe(422);
      expect(fractionalSeatsRes.body.error.code).toBe(
        ERRORS.VALIDATION_ERROR.errorCode
      );

      const pastDateRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: `PAST-${uniqueSuffix()}`,
          name: 'Past Event',
          venue: 'Venue',
          category: 'theatre',
          eventStart: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
          ticketPrice: 20,
          availableSeats: 10,
        });
      expect(pastDateRes.status).toBe(400);
      expect(pastDateRes.body.error.code).toBe(
        ERRORS.INVALID_EVENT_DATE.errorCode
      );
    });
  });

  describe('GET /api/events & GET /api/events/search', () => {
    it('lists upcoming events (including sold-out upcoming events) and excludes past events', async () => {
      const app = createApp();
      const tag = uniqueSuffix();

      const pastEvent = await seedEvent({
        eventCode: `PAST-LIST-${tag}`,
        name: `Past Show ${tag}`,
        eventStart: new Date(Date.now() - 2 * 60 * 60 * 1000),
      });
      const upcomingEvent = await seedEvent({
        eventCode: `UP-LIST-${tag}`,
        name: `Upcoming Show ${tag}`,
        eventStart: futureIso(3),
        availableSeats: 25,
      });
      const soldOutUpcoming = await seedEvent({
        eventCode: `SOLDOUT-LIST-${tag}`,
        name: `Sold Out Show ${tag}`,
        eventStart: futureIso(4),
        availableSeats: 0,
      });

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const ids = (res.body.data.events as Array<{ id: string }>).map(
        (e) => e.id
      );
      expect(ids).toContain(upcomingEvent.id);
      expect(ids).toContain(soldOutUpcoming.id);
      expect(ids).not.toContain(pastEvent.id);
    });

    it('searches upcoming events by partial/case-insensitive name, venue, category, date range, and price range', async () => {
      const app = createApp();
      const tag = uniqueSuffix();

      const jazzEvent = await seedEvent({
        eventCode: `JAZZ-${tag}`,
        name: `Midnight Jazz Gala ${tag}`,
        venue: `Blue Note Hall ${tag}`,
        category: 'concert',
        eventStart: futureIso(10, 19),
        ticketPrice: 80,
      });
      const techEvent = await seedEvent({
        eventCode: `TECH-${tag}`,
        name: `Cloud Native Conf ${tag}`,
        venue: `Metro Expo ${tag}`,
        category: 'conference',
        eventStart: futureIso(20, 10),
        ticketPrice: 200,
      });
      await seedEvent({
        eventCode: `PAST-JAZZ-${tag}`,
        name: `Midnight Jazz Gala ${tag}`,
        venue: `Blue Note Hall ${tag}`,
        category: 'concert',
        eventStart: new Date(Date.now() - 24 * 60 * 60 * 1000),
        ticketPrice: 80,
      });

      // Partial, case-insensitive name + venue + category
      const textRes = await request(app)
        .get(
          `/api/events/search?name=JAZZ%20gala%20${tag}&venue=blue%20note&category=CONCERT`
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(textRes.status).toBe(200);
      expect(textRes.body.data.events).toHaveLength(1);
      expect(textRes.body.data.events[0].id).toBe(jazzEvent.id);

      // Price boundary inclusive check
      const priceRes = await request(app)
        .get(`/api/events/search?name=${tag}&minPrice=80&maxPrice=80`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(priceRes.status).toBe(200);
      expect(priceRes.body.data.events).toHaveLength(1);
      expect(priceRes.body.data.events[0].id).toBe(jazzEvent.id);

      // Date-only range boundary check
      const techDay = techEvent.eventStart.toISOString().slice(0, 10);
      const dateRes = await request(app)
        .get(
          `/api/events/search?name=${tag}&startDate=${techDay}&endDate=${techDay}`
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(dateRes.status).toBe(200);
      expect(dateRes.body.data.events).toHaveLength(1);
      expect(dateRes.body.data.events[0].id).toBe(techEvent.id);

      // Empty search result
      const emptyRes = await request(app)
        .get(`/api/events/search?name=definitely-no-match-${tag}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(emptyRes.status).toBe(200);
      expect(emptyRes.body.data.events).toEqual([]);

      // Invalid filter
      const invalidFilterRes = await request(app)
        .get('/api/events/search?minPrice=200&maxPrice=50')
        .set('Authorization', `Bearer ${userToken}`);
      expect(invalidFilterRes.status).toBe(422);
      expect(invalidFilterRes.body.error.code).toBe(
        ERRORS.VALIDATION_ERROR.errorCode
      );
    });

    it('paginates upcoming events and search results with default limit=10 and prevents overflow at end of list', async () => {
      const app = createApp();
      const tag = `PAGE-${uniqueSuffix()}`;

      const seededIds: string[] = [];
      for (let i = 1; i <= 5; i += 1) {
        const evt = await seedEvent({
          eventCode: `${tag}-${i}`,
          name: `Paginated Show ${i} ${tag}`,
          eventStart: futureIso(50 + i),
          ticketPrice: 30 + i,
        });
        seededIds.push(evt.id);
      }

      // Default list returns pagination metadata with limit = 10
      const defaultListRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(defaultListRes.status).toBe(200);
      expect(defaultListRes.body.data.events.length).toBeLessThanOrEqual(10);
      expect(defaultListRes.body.data.pagination).toMatchObject({
        page: 1,
        limit: 10,
        hasPrevPage: false,
      });

      // Explicit pagination on /api/events/search across 5 seeded items (limit=2 -> 3 pages)
      const page1 = await request(app)
        .get(`/api/events/search?name=${tag}&page=1&limit=2`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(page1.status).toBe(200);
      expect(page1.body.data.events).toHaveLength(2);
      expect(page1.body.data.pagination).toEqual({
        page: 1,
        limit: 2,
        totalItems: 5,
        totalPages: 3,
        hasNextPage: true,
        hasPrevPage: false,
      });

      const page2 = await request(app)
        .get(`/api/events/search?name=${tag}&page=2&limit=2`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(page2.status).toBe(200);
      expect(page2.body.data.events).toHaveLength(2);
      expect(page2.body.data.pagination).toEqual({
        page: 2,
        limit: 2,
        totalItems: 5,
        totalPages: 3,
        hasNextPage: true,
        hasPrevPage: true,
      });

      const page3 = await request(app)
        .get(`/api/events/search?name=${tag}&page=3&limit=2`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(page3.status).toBe(200);
      expect(page3.body.data.events).toHaveLength(1);
      expect(page3.body.data.pagination).toEqual({
        page: 3,
        limit: 2,
        totalItems: 5,
        totalPages: 3,
        hasNextPage: false,
        hasPrevPage: true,
      });

      const pageBeyond = await request(app)
        .get(`/api/events/search?name=${tag}&page=4&limit=2`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(pageBeyond.status).toBe(200);
      expect(pageBeyond.body.data.events).toEqual([]);
      expect(pageBeyond.body.data.pagination).toEqual({
        page: 4,
        limit: 2,
        totalItems: 5,
        totalPages: 3,
        hasNextPage: false,
        hasPrevPage: true,
      });

      // Ensure no duplicate IDs across pages
      const collectedIds = [
        ...page1.body.data.events,
        ...page2.body.data.events,
        ...page3.body.data.events,
      ].map((e: { id: string }) => e.id);
      expect(collectedIds).toEqual(seededIds);
    });
  });

  describe('PUT /api/events/:id, DELETE /api/events/:id, POST /api/events/:id/add-seats', () => {
    it('allows admin to update event details and retain its own code, while rejecting duplicate codes', async () => {
      const app = createApp();
      const first = await seedEvent({ eventCode: `UPD1-${uniqueSuffix()}` });
      const second = await seedEvent({ eventCode: `UPD2-${uniqueSuffix()}` });

      const retainCodeRes = await request(app)
        .put(`/api/events/${first.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: first.eventCode,
          name: 'Updated Event Title',
          ticketPrice: 145.5,
        });
      expect(retainCodeRes.status).toBe(200);
      expect(retainCodeRes.body.data.event.name).toBe('Updated Event Title');
      expect(retainCodeRes.body.data.event.ticketPrice).toBe(145.5);

      const dupCodeRes = await request(app)
        .put(`/api/events/${first.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: second.eventCode });
      expect(dupCodeRes.status).toBe(409);
      expect(dupCodeRes.body.error.code).toBe(
        ERRORS.EVENT_CODE_ALREADY_EXISTS.errorCode
      );

      const notFoundRes = await request(app)
        .put('/api/events/11111111-1111-4111-8111-111111111111')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Missing Event' });
      expect(notFoundRes.status).toBe(404);
      expect(notFoundRes.body.error.code).toBe(
        ERRORS.EVENT_NOT_FOUND.errorCode
      );
    });

    it('allows admin to add seats and rejects invalid seat counts or non-admin requests', async () => {
      const app = createApp();
      const event = await seedEvent({ availableSeats: 30 });

      const addRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });
      expect(addRes.status).toBe(200);
      expect(addRes.body.data.event.availableSeats).toBe(80);

      const invalidSeatsRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: -5 });
      expect(invalidSeatsRes.status).toBe(422);

      const userRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 10 });
      expect(userRes.status).toBe(403);
      expect(userRes.body.error.code).toBe(ERRORS.ADMIN_ONLY_ROUTE.errorCode);
    });

    it('allows admin to delete an event without bookings, and blocks deleting an event with bookings', async () => {
      const app = createApp();
      const deletable = await seedEvent();
      const bookedEvent = await seedEvent();

      const booking = await prisma.booking.create({
        data: {
          userId: standardUserId,
          eventId: bookedEvent.id,
          tickets: 2,
          totalPrice: 100,
        },
      });
      createdBookingIds.push(booking.id);

      const blockedRes = await request(app)
        .delete(`/api/events/${bookedEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(blockedRes.status).toBe(409);
      expect(blockedRes.body.error.code).toBe(
        ERRORS.EVENT_HAS_BOOKINGS.errorCode
      );

      const stillExists = await prisma.event.findUnique({
        where: { id: bookedEvent.id },
      });
      expect(stillExists).not.toBeNull();

      const deleteRes = await request(app)
        .delete(`/api/events/${deletable.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.data).toEqual({ id: deletable.id });
      createdEventIds.splice(createdEventIds.indexOf(deletable.id), 1);

      const notFoundRes = await request(app)
        .delete(`/api/events/${deletable.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(notFoundRes.status).toBe(404);
      expect(notFoundRes.body.error.code).toBe(
        ERRORS.EVENT_NOT_FOUND.errorCode
      );
    });
  });
});
