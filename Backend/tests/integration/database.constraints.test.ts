import 'dotenv/config';
import { Prisma } from '@prisma/client';
import prisma from '../../src/config/database';

jest.setTimeout(80000);

async function expectConstraintViolation(
  promise: Promise<unknown>,
  expectedPattern: RegExp
): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (err) {
    caught = err;
  }

  expect(
    caught instanceof Prisma.PrismaClientKnownRequestError ||
      caught instanceof Prisma.PrismaClientUnknownRequestError
  ).toBe(true);
  const message = caught instanceof Error ? caught.message : String(caught);
  const code =
    caught instanceof Prisma.PrismaClientKnownRequestError ? caught.code : '';
  expect(`${code} ${message}`).toMatch(expectedPattern);
}

describe('Database schema models and PostgreSQL constraints', () => {
  const createdBookingIds: string[] = [];
  const createdEventIds: string[] = [];
  const createdUserIds: string[] = [];

  const uniqueSuffix = () =>
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    if (createdBookingIds.length > 0) {
      await prisma.booking.deleteMany({
        where: { id: { in: createdBookingIds.splice(0) } },
      });
    }
    await Promise.all([
      createdEventIds.length > 0
        ? prisma.event.deleteMany({
            where: { id: { in: createdEventIds.splice(0) } },
          })
        : Promise.resolve(),
      createdUserIds.length > 0
        ? prisma.user.deleteMany({
            where: { id: { in: createdUserIds.splice(0) } },
          })
        : Promise.resolve(),
    ]);
    await prisma.$disconnect();
  });

  async function createTestUser(
    overrides: Partial<{
      name: string;
      email: string;
      passwordHash: string;
      role: string;
    }> = {}
  ) {
    const suffix = uniqueSuffix();
    const user = await prisma.user.create({
      data: {
        name: overrides.name ?? 'Test User',
        email: overrides.email ?? `user-${suffix}@example.com`,
        passwordHash: overrides.passwordHash ?? 'hashed-password-placeholder',
        ...(overrides.role !== undefined ? { role: overrides.role } : {}),
      },
    });
    createdUserIds.push(user.id);
    return user;
  }

  async function createTestEvent(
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
        name: overrides.name ?? 'Tech Conference',
        venue: overrides.venue ?? 'Main Auditorium',
        category: overrides.category ?? 'conference',
        eventStart:
          overrides.eventStart ??
          new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        ticketPrice: overrides.ticketPrice ?? 49.99,
        availableSeats: overrides.availableSeats ?? 100,
      },
    });
    createdEventIds.push(event.id);
    return event;
  }

  describe('User model and constraints', () => {
    it('persists a user with default role "user"', async () => {
      const email = `alice-${uniqueSuffix()}@example.com`;
      const user = await createTestUser({ name: 'Alice', email });

      expect(user.id).toBeDefined();
      expect(user.email).toBe(email);
      expect(user.role).toBe('user');
      expect(user.createdAt).toBeInstanceOf(Date);
      expect(user.updatedAt).toBeInstanceOf(Date);
    });

    it('rejects duplicate emails case-insensitively', async () => {
      const suffix = uniqueSuffix();
      await createTestUser({ email: `dup-${suffix}@example.com` });

      await expectConstraintViolation(
        createTestUser({ email: `DUP-${suffix}@EXAMPLE.COM` }),
        /P2002|users_email_unique/
      );
    });

    it('rejects invalid user roles via CHECK constraint', async () => {
      await expectConstraintViolation(
        createTestUser({ role: 'superadmin' }),
        /users_role_check|23514/
      );
    });

    it('rejects blank user names via CHECK constraint', async () => {
      await expectConstraintViolation(
        createTestUser({ name: '   ' }),
        /users_name_not_empty|23514/
      );
    });
  });

  describe('Event model and constraints', () => {
    it('persists an event with required fields', async () => {
      const code = `CONF-${uniqueSuffix()}`;
      const event = await createTestEvent({
        eventCode: code,
        ticketPrice: 120.5,
        availableSeats: 50,
      });

      expect(event.id).toBeDefined();
      expect(event.eventCode).toBe(code);
      expect(Number(event.ticketPrice)).toBe(120.5);
      expect(event.availableSeats).toBe(50);
    });

    it('rejects duplicate event codes', async () => {
      const code = `UNIQUE-${uniqueSuffix()}`;
      await createTestEvent({ eventCode: code });

      await expectConstraintViolation(
        createTestEvent({ eventCode: code }),
        /P2002|event_code/
      );
    });

    it('rejects negative ticket prices via CHECK constraint', async () => {
      await expectConstraintViolation(
        createTestEvent({ ticketPrice: -10 }),
        /events_ticket_price_non_negative|23514/
      );
    });

    it('rejects negative available seats via CHECK constraint', async () => {
      await expectConstraintViolation(
        createTestEvent({ availableSeats: -1 }),
        /events_available_seats_non_negative|23514/
      );
    });
  });

  describe('Booking model, relationships, and deletion safety', () => {
    let sharedUserId: string;
    let sharedEventId: string;

    beforeAll(async () => {
      const [user, event] = await Promise.all([
        createTestUser(),
        createTestEvent({ ticketPrice: 25, availableSeats: 10 }),
      ]);
      sharedUserId = user.id;
      sharedEventId = event.id;
    });

    it('persists a booking linked to user and event with default status "confirmed"', async () => {
      const booking = await prisma.booking.create({
        data: {
          userId: sharedUserId,
          eventId: sharedEventId,
          tickets: 2,
          totalPrice: 50,
        },
      });
      createdBookingIds.push(booking.id);

      expect(booking.id).toBeDefined();
      expect(booking.userId).toBe(sharedUserId);
      expect(booking.eventId).toBe(sharedEventId);
      expect(booking.tickets).toBe(2);
      expect(Number(booking.totalPrice)).toBe(50);
      expect(booking.status).toBe('confirmed');
      expect(booking.bookedAt).toBeInstanceOf(Date);
    });

    it('rejects zero or negative ticket quantities via CHECK constraint', async () => {
      await Promise.all([
        expectConstraintViolation(
          prisma.booking.create({
            data: {
              userId: sharedUserId,
              eventId: sharedEventId,
              tickets: 0,
              totalPrice: 0,
            },
          }),
          /bookings_tickets_positive|23514/
        ),
        expectConstraintViolation(
          prisma.booking.create({
            data: {
              userId: sharedUserId,
              eventId: sharedEventId,
              tickets: -2,
              totalPrice: 0,
            },
          }),
          /bookings_tickets_positive|23514/
        ),
      ]);
    });

    it('rejects negative total prices and invalid booking statuses', async () => {
      await Promise.all([
        expectConstraintViolation(
          prisma.booking.create({
            data: {
              userId: sharedUserId,
              eventId: sharedEventId,
              tickets: 1,
              totalPrice: -5,
            },
          }),
          /bookings_total_price_non_negative|23514/
        ),
        expectConstraintViolation(
          prisma.booking.create({
            data: {
              userId: sharedUserId,
              eventId: sharedEventId,
              tickets: 1,
              totalPrice: 20,
              status: 'pending',
            },
          }),
          /bookings_status_check|23514/
        ),
      ]);
    });

    it('prevents deleting an event when bookings exist (ON DELETE RESTRICT)', async () => {
      const event = await createTestEvent();
      const booking = await prisma.booking.create({
        data: {
          userId: sharedUserId,
          eventId: event.id,
          tickets: 1,
          totalPrice: 49.99,
        },
      });
      createdBookingIds.push(booking.id);

      await expectConstraintViolation(
        prisma.event.delete({ where: { id: event.id } }),
        /P2003|23503|bookings_event_fk/
      );
    });

    it('allows deleting an event when no bookings exist', async () => {
      const event = await createTestEvent();

      await prisma.event.delete({ where: { id: event.id } });
      createdEventIds.splice(createdEventIds.indexOf(event.id), 1);

      const found = await prisma.event.findUnique({ where: { id: event.id } });
      expect(found).toBeNull();
    });
  });
});
