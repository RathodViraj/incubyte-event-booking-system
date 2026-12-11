import 'dotenv/config';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import prisma from '../../src/config/database';
import { ERRORS } from '../../src/errors';

jest.setTimeout(60000);

describe('Module 11 Backend Improvements: INR, Ticket Classes, Google Maps URL, GST & Admin Restriction (integration)', () => {
  const testSecret =
    process.env.JWT_SECRET || 'integration-test-jwt-secret-32-chars';

  const createdEventIds: string[] = [];
  const createdUserIds: string[] = [];

  let adminToken: string;
  let userToken: string;

  const uniqueSuffix = () =>
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const futureIso = (daysAhead = 14) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  async function seedUser(role: 'user' | 'admin') {
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const user = await prisma.user.create({
      data: {
        name: `M11 Test ${role}`,
        email: `m11-${role}-${uniqueSuffix()}@example.com`,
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

    const [adminSeed, userSeed] = await Promise.all([
      seedUser('admin'),
      seedUser('user'),
    ]);
    adminToken = adminSeed.token;
    userToken = userSeed.token;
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

  it('creates an event with ticket classes (INR), GST rate, and Google Maps URL, and allows adding/updating/removing map URL', async () => {
    const app = createApp();
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `M11-FEST-${uniqueSuffix()}`,
        name: 'Indie Music Gala',
        venue: 'Jio World Garden',
        category: 'concert',
        eventStart: futureIso(10),
        gstRate: 18,
        googleMapsUrl: 'https://maps.google.com/?q=Jio+World+Garden',
        ticketClasses: [
          { name: 'Silver', price: 499.99, availableSeats: 50 },
          { name: 'VIP', price: 1499.5, availableSeats: 10 },
        ],
      });

    expect(createRes.status).toBe(201);
    const created = createRes.body.data.event;
    createdEventIds.push(created.id);

    expect(created.currency).toBe('INR');
    expect(created.gstRate).toBe(18);
    expect(created.googleMapsUrl).toBe(
      'https://maps.google.com/?q=Jio+World+Garden'
    );
    expect(created.ticketPrice).toBe(499.99);
    expect(created.availableSeats).toBe(60);
    expect(created.ticketClasses).toHaveLength(2);
    expect(created.ticketClasses[0]).toMatchObject({
      name: 'Silver',
      price: 499.99,
      availableSeats: 50,
      currency: 'INR',
    });

    // Update map URL
    const updateMapRes = await request(app)
      .put(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        googleMapsUrl: 'https://maps.app.goo.gl/updatedPlace',
      });
    expect(updateMapRes.status).toBe(200);
    expect(updateMapRes.body.data.event.googleMapsUrl).toBe(
      'https://maps.app.goo.gl/updatedPlace'
    );

    // Remove map URL
    const removeMapRes = await request(app)
      .put(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ googleMapsUrl: null });
    expect(removeMapRes.status).toBe(200);
    expect(removeMapRes.body.data.event.googleMapsUrl).toBeNull();
  });

  it('prevents admin accounts from booking tickets without changing seat availability', async () => {
    const app = createApp();
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `M11-ADMIN-${uniqueSuffix()}`,
        name: 'Admin Restricted Event',
        venue: 'Main Hall',
        category: 'conference',
        eventStart: futureIso(8),
        gstRate: 18,
        ticketClasses: [{ name: 'Standard', price: 1000, availableSeats: 25 }],
      });
    const created = createRes.body.data.event;
    createdEventIds.push(created.id);

    const adminBookRes = await request(app)
      .post(`/api/events/${created.id}/book`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        tickets: 2,
        ticketClassId: created.ticketClasses[0].id,
      });

    expect(adminBookRes.status).toBe(403);
    expect(adminBookRes.body.error.code).toBe(ERRORS.FORBIDDEN.errorCode);

    const refreshed = await prisma.event.findUnique({
      where: { id: created.id },
    });
    expect(refreshed?.availableSeats).toBe(25);
  });

  it('calculates GST breakdown in INR per ticket class, maintains independent class availability, preserves GST snapshot, and restores class seats on cancel', async () => {
    const app = createApp();
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `M11-GST-${uniqueSuffix()}`,
        name: 'Tech Summit India',
        venue: 'Bengaluru Convention Center',
        category: 'conference',
        eventStart: futureIso(12),
        gstRate: 18,
        ticketClasses: [
          { name: 'Early Bird', price: 499.99, availableSeats: 5 },
          { name: 'Executive', price: 1500, availableSeats: 2 },
        ],
      });
    const event = createRes.body.data.event;
    createdEventIds.push(event.id);

    const earlyBird = event.ticketClasses.find(
      (c: { name: string }) => c.name === 'Early Bird'
    );
    const executive = event.ticketClasses.find(
      (c: { name: string }) => c.name === 'Executive'
    );

    // Multi-class event requires ticketClassId
    const missingClassRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(missingClassRes.status).toBe(400);
    expect(missingClassRes.body.error.code).toBe(
      ERRORS.TICKET_CLASS_REQUIRED.errorCode
    );

    // Book 3 Early Bird tickets @ 499.99 with 18% GST
    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3, ticketClassId: earlyBird.id });

    expect(bookRes.status).toBe(201);
    const booking = bookRes.body.data.booking;
    expect(booking).toMatchObject({
      ticketClassId: earlyBird.id,
      ticketClassName: 'Early Bird',
      tickets: 3,
      unitPrice: 499.99,
      baseAmount: 1499.97,
      gstRate: 18,
      gstAmount: 269.99,
      totalPrice: 1769.96,
      currency: 'INR',
      status: 'confirmed',
    });

    // Early Bird seats decreased to 2; Executive untouched at 2
    const [ebAfterBook, execAfterBook] = await Promise.all([
      prisma.ticketClass.findUnique({ where: { id: earlyBird.id } }),
      prisma.ticketClass.findUnique({ where: { id: executive.id } }),
    ]);
    expect(ebAfterBook?.availableSeats).toBe(2);
    expect(execAfterBook?.availableSeats).toBe(2);

    // Sell out Executive class (2 seats), confirm Early Bird can still be booked
    const sellOutExec = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2, ticketClassId: executive.id });
    expect(sellOutExec.status).toBe(201);

    const failExec = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1, ticketClassId: executive.id });
    expect(failExec.status).toBe(409);
    expect(failExec.body.error.code).toBe(ERRORS.EVENT_SOLD_OUT.errorCode);

    // Admin changes event GST rate to 28% and updates prices
    const updateGstRes = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ gstRate: 28 });
    expect(updateGstRes.status).toBe(200);
    expect(updateGstRes.body.data.event.gstRate).toBe(28);

    // Existing booking retains original 18% GST snapshot in GET /api/bookings/me
    const myBookingsRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(myBookingsRes.status).toBe(200);
    const storedBooking = myBookingsRes.body.data.bookings.find(
      (b: { id: string }) => b.id === booking.id
    );
    expect(storedBooking).toMatchObject({
      gstRate: 18,
      baseAmount: 1499.97,
      gstAmount: 269.99,
      totalPrice: 1769.96,
      currency: 'INR',
    });

    // Admin cannot remove a ticket class with existing bookings
    const removeBookedClassRes = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ticketClasses: [
          {
            id: executive.id,
            name: 'Executive',
            price: 1500,
            availableSeats: 0,
          },
        ],
      });
    expect(removeBookedClassRes.status).toBe(409);
    expect(removeBookedClassRes.body.error.code).toBe(
      ERRORS.TICKET_CLASS_HAS_BOOKINGS.errorCode
    );

    // Admin adds seats to Early Bird ticket class specifically
    const addClassSeatsRes = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10, ticketClassId: earlyBird.id });
    expect(addClassSeatsRes.status).toBe(200);
    const updatedEb = addClassSeatsRes.body.data.event.ticketClasses.find(
      (c: { id: string }) => c.id === earlyBird.id
    );
    expect(updatedEb.availableSeats).toBe(12);

    // Cancel Early Bird booking -> restores 3 seats specifically to Early Bird (12 -> 15) and event (12 -> 15)
    const cancelRes = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.booking.status).toBe('cancelled');

    const [ebAfterCancel, execAfterCancel, eventAfterCancel] =
      await Promise.all([
        prisma.ticketClass.findUnique({ where: { id: earlyBird.id } }),
        prisma.ticketClass.findUnique({ where: { id: executive.id } }),
        prisma.event.findUnique({ where: { id: event.id } }),
      ]);
    expect(ebAfterCancel?.availableSeats).toBe(15);
    expect(execAfterCancel?.availableSeats).toBe(0);
    expect(eventAfterCancel?.availableSeats).toBe(15);
  });
});
