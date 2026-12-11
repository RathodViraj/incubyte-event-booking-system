import 'dotenv/config';
import os from 'os';
import path from 'path';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import prisma from '../../src/config/database';
import { ERRORS } from '../../src/errors';
import { LocalImageStorageProvider } from '../../src/modules/storage/localImageStorage.provider';

jest.setTimeout(60000);

describe('GET /api/bookings/:id/ticket (integration)', () => {
  const testSecret =
    process.env.JWT_SECRET || 'integration-test-jwt-secret-32-chars';

  const buildIsolatedApp = () =>
    createApp({
      imageStorageProvider: new LocalImageStorageProvider(
        path.join(os.tmpdir(), 'billet-ticket-int-storage'),
        '/api/uploads'
      ),
    });

  const createdEventIds: string[] = [];
  const createdUserIds: string[] = [];

  let ownerToken: string;
  let ownerId: string;
  let otherUserToken: string;
  let adminToken: string;

  const uniqueSuffix = () =>
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const futureDate = (daysAhead = 10) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

  async function seedUser(role: 'user' | 'admin') {
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const user = await prisma.user.create({
      data: {
        name: `Ticket Test ${role}`,
        email: `ticket-${role}-${uniqueSuffix()}@example.com`,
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

  async function seedEventWithTicketClassAndImage(
    overrides: Partial<{
      eventStart: Date;
      availableSeats: number;
      withPrimaryImage: boolean;
    }> = {}
  ) {
    const suffix = uniqueSuffix();
    const event = await prisma.event.create({
      data: {
        eventCode: `TKT-EVT-${suffix}`,
        name: `Ticket Pass Show ${suffix}`,
        venue: 'Grand Pavillion',
        category: 'concert',
        eventStart: overrides.eventStart ?? futureDate(),
        googleMapsUrl: 'https://maps.google.com/?q=Grand+Pavillion',
        ticketPrice: 400,
        gstRate: 18,
        currency: 'INR',
        availableSeats: overrides.availableSeats ?? 40,
        ticketClasses: {
          create: [
            {
              name: 'VIP Lounge',
              price: 1200,
              availableSeats: 20,
            },
          ],
        },
      },
      include: { ticketClasses: true },
    });

    if (overrides.withPrimaryImage !== false) {
      await prisma.eventImage.create({
        data: {
          eventId: event.id,
          storageKey: `events/${event.id}/hero-cover.jpg`,
          originalFilename: 'hero-cover.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 2048,
          isPrimary: true,
          sortOrder: 0,
        },
      });
    }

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
      await prisma.eventImage.deleteMany({
        where: { eventId: { in: createdEventIds } },
      });
      await prisma.ticketClass.deleteMany({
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

  it('rejects unauthenticated requests with 401 and invalid booking IDs with 422', async () => {
    const app = buildIsolatedApp();
    const validUuid = '11111111-1111-4111-8111-111111111111';

    const unauthRes = await request(app).get(
      `/api/bookings/${validUuid}/ticket`
    );
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.error.code).toBe(ERRORS.NO_TOKEN_PROVIDED.errorCode);

    const badUuidRes = await request(app)
      .get('/api/bookings/not-a-uuid/ticket')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(badUuidRes.status).toBe(422);
    expect(badUuidRes.body.error.code).toBe(ERRORS.VALIDATION_ERROR.errorCode);
  });

  it('returns 404 when booking ID does not exist', async () => {
    const app = buildIsolatedApp();
    const missingId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

    const res = await request(app)
      .get(`/api/bookings/${missingId}/ticket`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe(ERRORS.BOOKING_NOT_FOUND.errorCode);
  });

  it('returns 403 when another user or admin tries to download someone else ticket', async () => {
    const app = buildIsolatedApp();
    const event = await seedEventWithTicketClassAndImage();
    const vipClass = event.ticketClasses[0];

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 2, ticketClassId: vipClass.id });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.data.booking.id as string;

    const otherRes = await request(app)
      .get(`/api/bookings/${bookingId}/ticket`)
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(otherRes.status).toBe(403);
    expect(otherRes.body.error.code).toBe(
      ERRORS.BOOKING_OWNERSHIP_REQUIRED.errorCode
    );

    const adminRes = await request(app)
      .get(`/api/bookings/${bookingId}/ticket`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(403);
    expect(adminRes.body.error.code).toBe(
      ERRORS.BOOKING_OWNERSHIP_REQUIRED.errorCode
    );
  });

  it('returns 409 for cancelled bookings and omits active QR on /api/bookings/me', async () => {
    const app = buildIsolatedApp();
    const event = await seedEventWithTicketClassAndImage();
    const vipClass = event.ticketClasses[0];

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 2, ticketClassId: vipClass.id });
    const bookingId = bookRes.body.data.booking.id as string;

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(cancelRes.status).toBe(200);

    const ticketRes = await request(app)
      .get(`/api/bookings/${bookingId}/ticket`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ticketRes.status).toBe(409);
    expect(ticketRes.body.error.code).toBe(
      ERRORS.TICKET_UNAVAILABLE_FOR_CANCELLED_BOOKING.errorCode
    );

    const meRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${ownerToken}`);
    const cancelledRow = meRes.body.data.bookings.find(
      (b: { id: string }) => b.id === bookingId
    );
    expect(cancelledRow).toBeDefined();
    expect(cancelledRow.qrCodeDataUrl).toBeNull();
    expect(cancelledRow.qrPayload).toBeNull();
  });

  it('returns full ticket details, primary image URL, GST breakdown, and exact matching QR with /api/bookings/me for 10-ticket booking', async () => {
    const app = buildIsolatedApp();
    const event = await seedEventWithTicketClassAndImage();
    const vipClass = event.ticketClasses[0];

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 10, ticketClassId: vipClass.id });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.data.booking.id as string;

    const ticketRes = await request(app)
      .get(`/api/bookings/${bookingId}/ticket`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ticketRes.status).toBe(200);

    const ticket = ticketRes.body.data.ticket;
    expect(ticket).toMatchObject({
      bookingId,
      eventId: event.id,
      eventCode: event.eventCode,
      eventName: event.name,
      venue: 'Grand Pavillion',
      category: 'concert',
      googleMapsUrl: 'https://maps.google.com/?q=Grand+Pavillion',
      status: 'confirmed',
      ticketClassId: vipClass.id,
      ticketClassName: 'VIP Lounge',
      tickets: 10,
      unitPrice: 1200,
      baseAmount: 12000,
      gstRate: 18,
      gstAmount: 2160,
      totalPrice: 14160,
      currency: 'INR',
      primaryImageUrl: `/api/uploads/events/${event.id}/hero-cover.jpg`,
    });
    expect(ticket.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(ticket.qrPayload).toMatchObject({
      v: 1,
      type: 'billet_ticket',
      bookingId,
      eventId: event.id,
      eventCode: event.eventCode,
      ticketClassName: 'VIP Lounge',
      tickets: 10,
    });
    expect(JSON.stringify(ticket.qrPayload)).not.toContain(ownerId);
    expect(JSON.stringify(ticket.qrPayload)).not.toContain('example.com');

    const meRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(meRes.status).toBe(200);
    const matchingBooking = meRes.body.data.bookings.find(
      (b: { id: string }) => b.id === bookingId
    );
    expect(matchingBooking).toBeDefined();
    expect(matchingBooking.qrCodeDataUrl).toBe(ticket.qrCodeDataUrl);
    expect(matchingBooking.qrPayload).toEqual(ticket.qrPayload);
  });

  it('still allows ticket download for a confirmed booking after event start time has passed', async () => {
    const app = buildIsolatedApp();
    const pastStart = new Date(Date.now() - 30 * 60 * 1000);
    const event = await seedEventWithTicketClassAndImage({
      eventStart: futureDate(1),
      withPrimaryImage: false,
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 1, ticketClassId: event.ticketClasses[0].id });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.data.booking.id as string;

    await prisma.event.update({
      where: { id: event.id },
      data: { eventStart: pastStart },
    });

    const ticketRes = await request(app)
      .get(`/api/bookings/${bookingId}/ticket`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ticketRes.status).toBe(200);
    expect(ticketRes.body.data.ticket.primaryImageUrl).toBeNull();
    expect(ticketRes.body.data.ticket.qrCodeDataUrl).toMatch(
      /^data:image\/png;base64,/
    );
  });
});
