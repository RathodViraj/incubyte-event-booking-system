import 'dotenv/config';
import fs from 'fs/promises';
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

// Minimal valid 1x1 PNG & JPEG magic-byte buffers
const validPng = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06,
  0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89,
]);
const validJpeg = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff,
  0xd9,
]);

describe('Event image upload, retrieval, replacement, and deletion (integration)', () => {
  const testSecret =
    process.env.JWT_SECRET || 'integration-test-jwt-secret-32-chars';

  const createdBookingIds: string[] = [];
  const createdEventIds: string[] = [];
  const createdUserIds: string[] = [];

  let tempUploadDir: string;
  let adminToken: string;
  let userToken: string;

  const uniqueSuffix = () =>
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const futureIso = (daysAhead: number) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  function buildTestApp() {
    const storageProvider = new LocalImageStorageProvider(
      tempUploadDir,
      '/api/uploads'
    );
    return createApp({ imageStorageProvider: storageProvider });
  }

  async function seedUser(role: 'user' | 'admin') {
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const user = await prisma.user.create({
      data: {
        name: `Img Test ${role}`,
        email: `img-${role}-${uniqueSuffix()}@example.com`,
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
    tempUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'billet-int-img-'));
    await prisma.$connect();

    const [adminSeed, userSeed] = await Promise.all([
      seedUser('admin'),
      seedUser('user'),
    ]);
    adminToken = adminSeed.token;
    userToken = userSeed.token;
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
    await fs.rm(tempUploadDir, { recursive: true, force: true });
  });

  it('creates an event with up to 3 images, treats the first as primary, serves files, and excludes images from list/search', async () => {
    const app = buildTestApp();
    const code = `IMG-CREATE-${uniqueSuffix()}`;

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('eventCode', code)
      .field('name', 'Visual Arts Expo')
      .field('venue', 'Gallery 9')
      .field('category', 'exhibition')
      .field('eventStart', futureIso(10))
      .field('gstRate', '18')
      .field(
        'ticketClasses',
        JSON.stringify([{ name: 'Standard', price: 500, availableSeats: 50 }])
      )
      .attach('images', validPng, {
        filename: 'cover.png',
        contentType: 'image/png',
      })
      .attach('images', validJpeg, {
        filename: 'stage.jpg',
        contentType: 'image/jpeg',
      });

    expect(createRes.status).toBe(201);
    const createdEvent = createRes.body.data.event;
    createdEventIds.push(createdEvent.id);

    // Event list & search must NOT include image data
    const listRes = await request(app)
      .get('/api/events?limit=50')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listRes.status).toBe(200);
    const listedEvent = (
      listRes.body.data.events as Array<Record<string, unknown>>
    ).find((e) => e.id === createdEvent.id);
    expect(listedEvent).toBeDefined();
    expect(listedEvent?.images).toBeUndefined();
    expect(listedEvent?.primaryImage).toBeUndefined();

    const searchRes = await request(app)
      .get(`/api/events/search?name=${encodeURIComponent('Visual Arts Expo')}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(searchRes.status).toBe(200);
    const searchedEvent = (
      searchRes.body.data.events as Array<Record<string, unknown>>
    ).find((e) => e.id === createdEvent.id);
    expect(searchedEvent?.images).toBeUndefined();
    expect(searchedEvent?.primaryImage).toBeUndefined();

    // Retrieve images via separate endpoint
    const imagesRes = await request(app)
      .get(`/api/events/${createdEvent.id}/images`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(imagesRes.status).toBe(200);
    expect(imagesRes.body.data.images).toHaveLength(2);
    expect(imagesRes.body.data.images[0].isPrimary).toBe(true);
    expect(imagesRes.body.data.images[1].isPrimary).toBe(false);
    expect(imagesRes.body.data.primaryImage.id).toBe(
      imagesRes.body.data.images[0].id
    );

    const primaryRes = await request(app)
      .get(`/api/events/${createdEvent.id}/images/primary`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(primaryRes.status).toBe(200);
    expect(primaryRes.body.data.primaryImage.id).toBe(
      imagesRes.body.data.images[0].id
    );

    // Static serving actually delivers stored image bytes
    const fileRes = await request(app).get(imagesRes.body.data.images[0].url);
    expect(fileRes.status).toBe(200);
    expect(Buffer.isBuffer(fileRes.body)).toBe(true);
    expect(fileRes.body.equals(validPng)).toBe(true);
  });

  it('supports uploading to existing event, enforces max 3 images, rejects invalid files, replaces, and promotes primary on delete', async () => {
    const app = buildTestApp();
    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `IMG-MGT-${uniqueSuffix()}`,
        name: 'Sound Lab',
        venue: 'Studio 1',
        category: 'concert',
        eventStart: futureIso(12),
        gstRate: 18,
        ticketClasses: [{ name: 'General', price: 300, availableSeats: 40 }],
      });
    const eventId = eventRes.body.data.event.id as string;
    createdEventIds.push(eventId);

    // Non-admin cannot upload
    const nonAdminRes = await request(app)
      .post(`/api/events/${eventId}/images`)
      .set('Authorization', `Bearer ${userToken}`)
      .attach('images', validPng, {
        filename: 'a.png',
        contentType: 'image/png',
      });
    expect(nonAdminRes.status).toBe(403);
    expect(nonAdminRes.body.error.code).toBe(ERRORS.ADMIN_ONLY_ROUTE.errorCode);

    // Invalid content pretending to be PNG
    const fakeRes = await request(app)
      .post(`/api/events/${eventId}/images`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('images', Buffer.from('not-really-an-image'), {
        filename: 'fake.png',
        contentType: 'image/png',
      });
    expect(fakeRes.status).toBe(422);
    expect(fakeRes.body.error.code).toBe(ERRORS.INVALID_IMAGE_TYPE.errorCode);

    // Upload 3 valid images (2 + 1)
    const uploadTwo = await request(app)
      .post(`/api/events/${eventId}/images`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('images', validPng, {
        filename: 'one.png',
        contentType: 'image/png',
      })
      .attach('images', validJpeg, {
        filename: 'two.jpg',
        contentType: 'image/jpeg',
      });
    expect(uploadTwo.status).toBe(201);
    expect(uploadTwo.body.data.images).toHaveLength(2);
    const firstId = uploadTwo.body.data.images[0].id as string;
    const secondId = uploadTwo.body.data.images[1].id as string;
    const firstUrl = uploadTwo.body.data.images[0].url as string;

    const uploadThird = await request(app)
      .post(`/api/events/${eventId}/images`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('images', validPng, {
        filename: 'three.png',
        contentType: 'image/png',
      });
    expect(uploadThird.status).toBe(201);
    expect(uploadThird.body.data.images).toHaveLength(3);

    // 4th image is rejected
    const uploadFourth = await request(app)
      .post(`/api/events/${eventId}/images`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('images', validPng, {
        filename: 'four.png',
        contentType: 'image/png',
      });
    expect(uploadFourth.status).toBe(409);
    expect(uploadFourth.body.error.code).toBe(
      ERRORS.MAX_EVENT_IMAGES_EXCEEDED.errorCode
    );

    // Replace primary image preserves isPrimary and deletes old file
    const replaceRes = await request(app)
      .put(`/api/events/${eventId}/images/${firstId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('image', validJpeg, {
        filename: 'replaced.jpg',
        contentType: 'image/jpeg',
      });
    expect(replaceRes.status).toBe(200);
    expect(replaceRes.body.data.image.isPrimary).toBe(true);
    expect(replaceRes.body.data.image.url).not.toBe(firstUrl);
    const oldFileRes = await request(app).get(firstUrl);
    expect(oldFileRes.status).toBe(404);

    // Delete primary image -> second image becomes primary automatically
    const deletePrimaryRes = await request(app)
      .delete(`/api/events/${eventId}/images/${firstId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deletePrimaryRes.status).toBe(200);
    expect(deletePrimaryRes.body.data.images).toHaveLength(2);
    expect(deletePrimaryRes.body.data.primaryImage.id).toBe(secondId);
  });

  it('cleans up stored images when an event is deleted, but preserves them if deletion is blocked by bookings', async () => {
    const app = buildTestApp();
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('eventCode', `IMG-DEL-${uniqueSuffix()}`)
      .field('name', 'Delete Cleanup Show')
      .field('venue', 'Arena')
      .field('category', 'concert')
      .field('eventStart', futureIso(15))
      .field(
        'ticketClasses',
        JSON.stringify([{ name: 'General', price: 200, availableSeats: 10 }])
      )
      .attach('images', validPng, {
        filename: 'del.png',
        contentType: 'image/png',
      });

    const eventId = createRes.body.data.event.id as string;
    const ticketClassId = createRes.body.data.event.ticketClasses[0]
      .id as string;
    createdEventIds.push(eventId);

    const imagesRes = await request(app)
      .get(`/api/events/${eventId}/images`)
      .set('Authorization', `Bearer ${userToken}`);
    const imageUrl = imagesRes.body.data.images[0].url as string;

    // Book a ticket so deletion is blocked
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1, ticketClassId });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.data.booking.id as string;
    createdBookingIds.push(bookingId);

    const blockedDelete = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(blockedDelete.status).toBe(409);

    // Stored image must still exist after failed delete!
    const stillExists = await request(app).get(imageUrl);
    expect(stillExists.status).toBe(200);

    // Clean up booking so event can be deleted cleanly
    await prisma.booking.delete({ where: { id: bookingId } });
    createdBookingIds.splice(createdBookingIds.indexOf(bookingId), 1);

    const deletedRes = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deletedRes.status).toBe(200);
    createdEventIds.splice(createdEventIds.indexOf(eventId), 1);

    // Stored image must now be removed!
    const afterDelete = await request(app).get(imageUrl);
    expect(afterDelete.status).toBe(404);
  });
});
