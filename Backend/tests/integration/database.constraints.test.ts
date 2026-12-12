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
      await expectConstraintViolation(
        prisma.booking.create({
          data: {
            userId: sharedUserId,
            eventId: sharedEventId,
            tickets: 0,
            totalPrice: 0,
          },
        }),
        /bookings_tickets_positive|23514/
      );

      await expectConstraintViolation(
        prisma.booking.create({
          data: {
            userId: sharedUserId,
            eventId: sharedEventId,
            tickets: -2,
            totalPrice: 0,
          },
        }),
        /bookings_tickets_positive|23514/
      );
    });

    it('rejects negative total prices and invalid booking statuses', async () => {
      await expectConstraintViolation(
        prisma.booking.create({
          data: {
            userId: sharedUserId,
            eventId: sharedEventId,
            tickets: 1,
            totalPrice: -5,
          },
        }),
        /bookings_total_price_non_negative|23514/
      );

      await expectConstraintViolation(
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
      );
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

  describe('TicketClass model, GST, INR currency, and max-10 trigger constraints', () => {
    it('enforces valid GST rate (0..100) and INR currency on events', async () => {
      await expectConstraintViolation(
        prisma.event.create({
          data: {
            eventCode: `GST-LOW-${uniqueSuffix()}`,
            name: 'Invalid GST Low',
            venue: 'Hall',
            category: 'conference',
            eventStart: new Date(Date.now() + 86400000),
            ticketPrice: 100,
            availableSeats: 10,
            gstRate: -1,
          },
        }),
        /events_gst_rate_range|23514/
      );

      await expectConstraintViolation(
        prisma.event.create({
          data: {
            eventCode: `GST-HIGH-${uniqueSuffix()}`,
            name: 'Invalid GST High',
            venue: 'Hall',
            category: 'conference',
            eventStart: new Date(Date.now() + 86400000),
            ticketPrice: 100,
            availableSeats: 10,
            gstRate: 100.01,
          },
        }),
        /events_gst_rate_range|23514/
      );

      await expectConstraintViolation(
        prisma.event.create({
          data: {
            eventCode: `CUR-${uniqueSuffix()}`,
            name: 'Non INR Event',
            venue: 'Hall',
            category: 'conference',
            eventStart: new Date(Date.now() + 86400000),
            ticketPrice: 100,
            availableSeats: 10,
            currency: 'USD',
          },
        }),
        /events_currency_inr|23514/
      );
    });

    it('enforces unique ticket class names per event case-insensitively and max 10 ticket classes trigger', async () => {
      const event = await createTestEvent();

      await prisma.ticketClass.create({
        data: {
          eventId: event.id,
          name: 'VIP',
          price: 1500,
          availableSeats: 20,
        },
      });

      await expectConstraintViolation(
        prisma.ticketClass.create({
          data: {
            eventId: event.id,
            name: 'vip',
            price: 1600,
            availableSeats: 10,
          },
        }),
        /P2002|ticket_classes_event_name_unique/
      );

      for (let i = 2; i <= 10; i += 1) {
        await prisma.ticketClass.create({
          data: {
            eventId: event.id,
            name: `Tier ${i}`,
            price: 100 * i,
            availableSeats: 10,
          },
        });
      }

      await expectConstraintViolation(
        prisma.ticketClass.create({
          data: {
            eventId: event.id,
            name: 'Tier 11',
            price: 1100,
            availableSeats: 10,
          },
        }),
        /ticket_classes_max_10_per_event|23514|cannot have more than 10 ticket classes/
      );
    });

    it('prevents deleting a ticket class when bookings reference it (ON DELETE RESTRICT)', async () => {
      const user = await createTestUser();
      const event = await createTestEvent();
      const ticketClass = await prisma.ticketClass.create({
        data: {
          eventId: event.id,
          name: 'Gold',
          price: 500,
          availableSeats: 10,
        },
      });

      const booking = await prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          ticketClassId: ticketClass.id,
          ticketClassName: ticketClass.name,
          tickets: 2,
          unitPrice: 500,
          baseAmount: 1000,
          gstRate: 18,
          gstAmount: 180,
          totalPrice: 1180,
          currency: 'INR',
        },
      });
      createdBookingIds.push(booking.id);

      await expectConstraintViolation(
        prisma.ticketClass.delete({ where: { id: ticketClass.id } }),
        /P2003|23503|bookings_ticket_class_fk/
      );
    });
  });

  describe('Event description and EventHype constraints (Module 14)', () => {
    it('enforces max 500-character limit on event description', async () => {
      const validEvent = await createTestEvent();
      const updatedValid = await prisma.event.update({
        where: { id: validEvent.id },
        data: { description: 'A'.repeat(500) },
      });
      expect(updatedValid.description).toHaveLength(500);

      await expectConstraintViolation(
        prisma.$executeRaw`
          UPDATE events SET description = ${'B'.repeat(501)} WHERE id = ${validEvent.id}::uuid
        `,
        /22001|23514|events_description_length_check|value too long/
      );
    });

    it('enforces one hype per user per event and cascades when unbooked event is deleted', async () => {
      const userA = await createTestUser();
      const userB = await createTestUser();
      const event = await createTestEvent();

      const hypeA = await prisma.eventHype.create({
        data: { eventId: event.id, userId: userA.id },
      });
      const hypeB = await prisma.eventHype.create({
        data: { eventId: event.id, userId: userB.id },
      });
      expect(hypeA.id).not.toBe(hypeB.id);

      await expectConstraintViolation(
        prisma.eventHype.create({
          data: { eventId: event.id, userId: userA.id },
        }),
        /P2002|23505|event_hypes_unique_user_event/
      );

      await prisma.event.delete({ where: { id: event.id } });
      createdEventIds.splice(createdEventIds.indexOf(event.id), 1);

      const remaining = await prisma.eventHype.findMany({
        where: { eventId: event.id },
      });
      expect(remaining).toHaveLength(0);
    });
  });

  describe('EventStaffAssignment and Booking check-in constraints (Module 15)', () => {
    it('allows event_staff role on users and enforces unique & role-checked staff assignments', async () => {
      const admin = await createTestUser({ role: 'admin' });
      const staff = await createTestUser({ role: 'event_staff' });
      const regularUser = await createTestUser({ role: 'user' });
      const event = await createTestEvent();

      expect(staff.role).toBe('event_staff');

      const assignment = await prisma.eventStaffAssignment.create({
        data: {
          staffId: staff.id,
          eventId: event.id,
          assignedBy: admin.id,
        },
      });
      expect(assignment.staffId).toBe(staff.id);
      expect(assignment.eventId).toBe(event.id);
      expect(assignment.assignedBy).toBe(admin.id);

      // Duplicate assignment for same staff + event is rejected
      await expectConstraintViolation(
        prisma.eventStaffAssignment.create({
          data: {
            staffId: staff.id,
            eventId: event.id,
            assignedBy: admin.id,
          },
        }),
        /P2002|23505|event_staff_assignments_unique_staff_event/
      );

      // Non-staff user cannot be assigned as event staff
      await expectConstraintViolation(
        prisma.eventStaffAssignment.create({
          data: {
            staffId: regularUser.id,
            eventId: event.id,
            assignedBy: admin.id,
          },
        }),
        /event_staff_assignments_staff_role_check|23514/
      );

      // Non-admin user cannot be recorded as assigned_by
      await expectConstraintViolation(
        prisma.eventStaffAssignment.create({
          data: {
            staffId: staff.id,
            eventId: (await createTestEvent()).id,
            assignedBy: regularUser.id,
          },
        }),
        /event_staff_assignments_assigned_by_role_check|23514/
      );
    });

    it('enforces booking check-in status, timestamp consistency, and cancelled check-in guard', async () => {
      const attendee = await createTestUser({ role: 'user' });
      const staff = await createTestUser({ role: 'event_staff' });
      const event = await createTestEvent({ availableSeats: 20 });

      const booking = await prisma.booking.create({
        data: {
          userId: attendee.id,
          eventId: event.id,
          tickets: 1,
          totalPrice: 50,
        },
      });
      createdBookingIds.push(booking.id);

      expect(booking.checkInStatus).toBe('not_checked_in');
      expect(booking.checkedInAt).toBeNull();
      expect(booking.checkedInBy).toBeNull();

      // Invalid check_in_status
      await expectConstraintViolation(
        prisma.booking.update({
          where: { id: booking.id },
          data: { checkInStatus: 'pending' },
        }),
        /bookings_check_in_status_check|23514/
      );

      // Checked-in without timestamp violates consistency constraint
      await expectConstraintViolation(
        prisma.booking.update({
          where: { id: booking.id },
          data: { checkInStatus: 'checked_in', checkedInAt: null },
        }),
        /bookings_check_in_consistency_check|23514/
      );

      // Valid check-in update succeeds
      const checkedIn = await prisma.booking.update({
        where: { id: booking.id },
        data: {
          checkInStatus: 'checked_in',
          checkedInAt: new Date(),
          checkedInBy: staff.id,
        },
      });
      expect(checkedIn.checkInStatus).toBe('checked_in');
      expect(checkedIn.checkedInAt).toBeInstanceOf(Date);
      expect(checkedIn.checkedInBy).toBe(staff.id);

      // Checked-in booking cannot simultaneously be marked cancelled
      await expectConstraintViolation(
        prisma.booking.update({
          where: { id: booking.id },
          data: { status: 'cancelled' },
        }),
        /bookings_cancelled_cannot_check_in|23514/
      );
    });
  });

  describe('Ticket, TicketTransfer, and TicketTransferItem constraints (Module 16)', () => {
    it('enforces unique seat_number per booking, ticket count <= booking.tickets, and ticket check-in constraints', async () => {
      const buyer = await createTestUser({ role: 'user' });
      const recipient = await createTestUser({ role: 'user' });
      const event = await createTestEvent({ availableSeats: 30 });

      const booking = await prisma.booking.create({
        data: {
          userId: buyer.id,
          eventId: event.id,
          tickets: 3,
          totalPrice: 150,
        },
      });
      createdBookingIds.push(booking.id);

      const ticket1 = await prisma.ticket.create({
        data: {
          bookingId: booking.id,
          eventId: event.id,
          originalOwnerId: buyer.id,
          currentOwnerId: buyer.id,
          seatNumber: 1,
        },
      });
      const ticket2 = await prisma.ticket.create({
        data: {
          bookingId: booking.id,
          eventId: event.id,
          originalOwnerId: buyer.id,
          currentOwnerId: recipient.id,
          seatNumber: 2,
          qrVersion: 2,
        },
      });
      expect(ticket1.qrVersion).toBe(1);
      expect(ticket2.currentOwnerId).toBe(recipient.id);

      // Duplicate seat_number for same booking rejected (only 2 of 3 tickets exist so trigger passes)
      await expectConstraintViolation(
        prisma.ticket.create({
          data: {
            bookingId: booking.id,
            eventId: event.id,
            originalOwnerId: buyer.id,
            currentOwnerId: buyer.id,
            seatNumber: 1,
          },
        }),
        /P2002|23505|tickets_unique_booking_seat/
      );

      // Seat number exceeding booking.tickets rejected via trigger
      await expectConstraintViolation(
        prisma.ticket.create({
          data: {
            bookingId: booking.id,
            eventId: event.id,
            originalOwnerId: buyer.id,
            currentOwnerId: buyer.id,
            seatNumber: 4,
          },
        }),
        /tickets_within_booking_count|23514/
      );

      // 3rd valid ticket succeeds, then 4th ticket count rejected via trigger
      await prisma.ticket.create({
        data: {
          bookingId: booking.id,
          eventId: event.id,
          originalOwnerId: buyer.id,
          currentOwnerId: buyer.id,
          seatNumber: 3,
        },
      });
      await expectConstraintViolation(
        prisma.ticket.create({
          data: {
            bookingId: booking.id,
            eventId: event.id,
            originalOwnerId: buyer.id,
            currentOwnerId: buyer.id,
            seatNumber: 4,
          },
        }),
        /tickets_within_booking_count|23514/
      );

      // Ticket check-in consistency
      await expectConstraintViolation(
        prisma.ticket.update({
          where: { id: ticket1.id },
          data: { checkInStatus: 'checked_in', checkedInAt: null },
        }),
        /tickets_check_in_consistency_check|23514/
      );
    });

    it('enforces no self-transfer, valid transfer status, positive count, and unique ticket per transfer', async () => {
      const sender = await createTestUser({ role: 'user' });
      const recipient = await createTestUser({ role: 'user' });
      const event = await createTestEvent({ availableSeats: 20 });

      const booking = await prisma.booking.create({
        data: {
          userId: sender.id,
          eventId: event.id,
          tickets: 2,
          totalPrice: 100,
        },
      });
      createdBookingIds.push(booking.id);

      const ticket = await prisma.ticket.create({
        data: {
          bookingId: booking.id,
          eventId: event.id,
          originalOwnerId: sender.id,
          currentOwnerId: recipient.id,
          seatNumber: 1,
          qrVersion: 2,
        },
      });

      // Self-transfer rejected
      await expectConstraintViolation(
        prisma.ticketTransfer.create({
          data: {
            bookingId: booking.id,
            eventId: event.id,
            senderId: sender.id,
            recipientId: sender.id,
            ticketCount: 1,
            status: 'accepted',
          },
        }),
        /ticket_transfers_no_self_transfer|23514/
      );

      // Invalid status rejected
      await expectConstraintViolation(
        prisma.ticketTransfer.create({
          data: {
            bookingId: booking.id,
            eventId: event.id,
            senderId: sender.id,
            recipientId: recipient.id,
            ticketCount: 1,
            status: 'unknown_status',
          },
        }),
        /ticket_transfers_status_check|23514/
      );

      const transfer = await prisma.ticketTransfer.create({
        data: {
          bookingId: booking.id,
          eventId: event.id,
          senderId: sender.id,
          recipientId: recipient.id,
          ticketCount: 1,
          status: 'accepted',
        },
      });

      await prisma.ticketTransferItem.create({
        data: {
          transferId: transfer.id,
          ticketId: ticket.id,
          previousQrVersion: 1,
          newQrVersion: 2,
        },
      });

      // Duplicate ticket in same transfer rejected
      await expectConstraintViolation(
        prisma.ticketTransferItem.create({
          data: {
            transferId: transfer.id,
            ticketId: ticket.id,
            previousQrVersion: 1,
            newQrVersion: 2,
          },
        }),
        /P2002|23505|ticket_transfer_items_unique_transfer_ticket/
      );

      // Clean up transfer rows before booking deletion in afterAll (ON DELETE RESTRICT)
      await prisma.ticketTransfer.delete({ where: { id: transfer.id } });
    });
  });
});
