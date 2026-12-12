import 'dotenv/config';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import prisma from '../../src/config/database';
import { ERRORS } from '../../src/errors';

jest.setTimeout(80000);

describe('Module 15: Event Staff Management, Authorization & QR Check-In (integration)', () => {
  const testSecret =
    process.env.JWT_SECRET || 'integration-test-jwt-secret-32-chars';

  const createdEventIds: string[] = [];
  const createdUserIds: string[] = [];

  let adminId: string;
  let adminToken: string;
  let attendeeId: string;
  let attendeeToken: string;

  const uniqueSuffix = () =>
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const futureDate = (daysAhead = 10) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

  async function seedUser(role: 'user' | 'admin') {
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const user = await prisma.user.create({
      data: {
        name: `M15 ${role}`,
        email: `m15-${role}-${uniqueSuffix()}@example.com`,
        passwordHash,
        role,
      },
    });
    createdUserIds.push(user.id);
    const token = jwt.sign(
      { sub: user.id, email: user.email, role },
      testSecret,
      { expiresIn: '1h' }
    );
    return { user, token };
  }

  async function createEventViaApi(name: string) {
    const app = createApp();
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `M15-${uniqueSuffix()}`,
        name,
        venue: 'Exhibition Hall A',
        category: 'conference',
        eventStart: futureDate().toISOString(),
        gstRate: 18,
        ticketClasses: [{ name: 'General', price: 500, availableSeats: 50 }],
      });
    expect(res.status).toBe(201);
    const event = res.body.data.event as { id: string; eventCode: string };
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
    adminId = adminSeed.user.id;
    adminToken = adminSeed.token;
    attendeeId = userSeed.user.id;
    attendeeToken = userSeed.token;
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
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds.splice(0) } },
      });
    }
    await prisma.$disconnect();
  });

  it('allows admin to create, list, assign/unassign events, update, and delete event_staff accounts without leaking passwordHash', async () => {
    const app = createApp();
    const [eventA, eventB] = await Promise.all([
      createEventViaApi('Staff Alpha Event'),
      createEventViaApi('Staff Beta Event'),
    ]);

    const staffEmail = `staff-crud-${uniqueSuffix()}@example.com`;
    const createRes = await request(app)
      .post('/api/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Gate Inspector',
        email: `  ${staffEmail.toUpperCase()}  `,
        password: 'StaffPassword123!',
        eventIds: [eventA.id],
      });

    expect(createRes.status).toBe(201);
    const createdStaff = createRes.body.data.staff as {
      id: string;
      name: string;
      email: string;
      role: string;
      assignedEvents: Array<{ id: string }>;
      passwordHash?: string;
    };
    createdUserIds.push(createdStaff.id);
    expect(createdStaff.email).toBe(staffEmail);
    expect(createdStaff.role).toBe('event_staff');
    expect(createdStaff.passwordHash).toBeUndefined();
    expect(createdStaff.assignedEvents.map((e) => e.id)).toEqual([eventA.id]);

    // Duplicate email rejected
    const dupRes = await request(app)
      .post('/api/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Duplicate Staff',
        email: staffEmail,
        password: 'StaffPassword123!',
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe(ERRORS.EMAIL_ALREADY_EXISTS.errorCode);

    // Assign Event B via POST /api/staff/:staffId/events
    const assignRes = await request(app)
      .post(`/api/staff/${createdStaff.id}/events`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventId: eventB.id });
    expect(assignRes.status).toBe(200);
    expect(
      (assignRes.body.data.staff.assignedEvents as Array<{ id: string }>).map(
        (e) => e.id
      )
    ).toEqual(expect.arrayContaining([eventA.id, eventB.id]));

    // Unassign Event A via DELETE /api/staff/:staffId/events/:eventId
    const unassignRes = await request(app)
      .delete(`/api/staff/${createdStaff.id}/events/${eventA.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(unassignRes.status).toBe(200);
    expect(
      (unassignRes.body.data.staff.assignedEvents as Array<{ id: string }>).map(
        (e) => e.id
      )
    ).toEqual([eventB.id]);

    // Update name + reset password
    const updateRes = await request(app)
      .patch(`/api/staff/${createdStaff.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Senior Gate Inspector', password: 'NewStaffPassword1!' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.staff.name).toBe('Senior Gate Inspector');

    // Login with new password succeeds
    const loginRes = await request(app).post('/api/auth/staff/login').send({
      email: staffEmail,
      password: 'NewStaffPassword1!',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.role).toBe('event_staff');

    // List staff includes updated staff
    const listRes = await request(app)
      .get('/api/staff')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(
      (listRes.body.data.staff as Array<{ id: string }>).some(
        (s) => s.id === createdStaff.id
      )
    ).toBe(true);

    // Delete staff account
    const deleteRes = await request(app)
      .delete(`/api/staff/${createdStaff.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);
    createdUserIds.splice(createdUserIds.indexOf(createdStaff.id), 1);

    const getDeletedRes = await request(app)
      .get(`/api/staff/${createdStaff.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getDeletedRes.status).toBe(404);
    expect(getDeletedRes.body.error.code).toBe(
      ERRORS.STAFF_NOT_FOUND.errorCode
    );
  });

  it('restricts event_staff to assigned events only and blocks admin/user actions', async () => {
    const app = createApp();
    const [assignedEvent, unassignedEvent] = await Promise.all([
      createEventViaApi('Assigned Event'),
      createEventViaApi('Unassigned Secret Event'),
    ]);

    const staffRes = await request(app)
      .post('/api/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Scoped Staff',
        email: `scoped-staff-${uniqueSuffix()}@example.com`,
        password: 'StaffPassword123!',
        eventIds: [assignedEvent.id],
      });
    const staff = staffRes.body.data.staff as { id: string; email: string };
    createdUserIds.push(staff.id);

    const loginRes = await request(app).post('/api/auth/staff/login').send({
      email: staff.email,
      password: 'StaffPassword123!',
    });
    const staffToken = loginRes.body.data.token as string;

    // Staff sees ONLY assignedEvent on GET /api/staff/events
    const assignedListRes = await request(app)
      .get('/api/staff/events')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(assignedListRes.status).toBe(200);
    expect(
      (assignedListRes.body.data.events as Array<{ id: string }>).map(
        (e) => e.id
      )
    ).toEqual([assignedEvent.id]);

    // Staff can inspect assigned event, rejected on unassigned event
    const okEventRes = await request(app)
      .get(`/api/staff/events/${assignedEvent.id}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(okEventRes.status).toBe(200);

    const forbiddenEventRes = await request(app)
      .get(`/api/staff/events/${unassignedEvent.id}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(forbiddenEventRes.status).toBe(403);
    expect(forbiddenEventRes.body.error.code).toBe(
      ERRORS.STAFF_NOT_ASSIGNED_TO_EVENT.errorCode
    );

    // Staff cannot access general event browsing, event management, booking, hype, or staff admin routes
    const browseRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(browseRes.status).toBe(403);

    const bookRes = await request(app)
      .post(`/api/events/${assignedEvent.id}/book`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ tickets: 1 });
    expect(bookRes.status).toBe(403);

    const hypeRes = await request(app)
      .post(`/api/events/${assignedEvent.id}/hype`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(hypeRes.status).toBe(403);

    const adminUpdateRes = await request(app)
      .put(`/api/events/${assignedEvent.id}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ name: 'Tampered' });
    expect(adminUpdateRes.status).toBe(403);
    expect(adminUpdateRes.body.error.code).toBe(
      ERRORS.ADMIN_ONLY_ROUTE.errorCode
    );

    const adminStaffCreateRes = await request(app)
      .post('/api/staff')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        name: 'Rogue Staff',
        email: `rogue-${uniqueSuffix()}@example.com`,
        password: 'StaffPassword123!',
      });
    expect(adminStaffCreateRes.status).toBe(403);
  });

  it('verifies QR codes, rejects invalid/unassigned/cancelled tickets, prevents concurrent duplicate check-in, and blocks post-checkin cancellation', async () => {
    const app = createApp();
    const [assignedEvent, otherEvent] = await Promise.all([
      createEventViaApi('CheckIn Concert'),
      createEventViaApi('Other Venue Show'),
    ]);

    const staffRes = await request(app)
      .post('/api/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Door Scanner',
        email: `scanner-${uniqueSuffix()}@example.com`,
        password: 'StaffPassword123!',
        eventIds: [assignedEvent.id],
      });
    const staff = staffRes.body.data.staff as { id: string; email: string };
    createdUserIds.push(staff.id);

    const staffLoginRes = await request(app)
      .post('/api/auth/staff/login')
      .send({
        email: staff.email,
        password: 'StaffPassword123!',
      });
    const staffToken = staffLoginRes.body.data.token as string;

    // Book 2 tickets for assignedEvent (confirmed), 1 for assignedEvent (to cancel), 1 for otherEvent
    const [bookValidRes, bookCancelRes, bookOtherRes] = await Promise.all([
      request(app)
        .post(`/api/events/${assignedEvent.id}/book`)
        .set('Authorization', `Bearer ${attendeeToken}`)
        .send({ tickets: 2 }),
      request(app)
        .post(`/api/events/${assignedEvent.id}/book`)
        .set('Authorization', `Bearer ${attendeeToken}`)
        .send({ tickets: 1 }),
      request(app)
        .post(`/api/events/${otherEvent.id}/book`)
        .set('Authorization', `Bearer ${attendeeToken}`)
        .send({ tickets: 1 }),
    ]);

    const validBookingId = bookValidRes.body.data.booking.id as string;
    const cancelBookingId = bookCancelRes.body.data.booking.id as string;
    const otherBookingId = bookOtherRes.body.data.booking.id as string;

    // Retrieve QR payloads from /api/bookings/me before cancelling cancelBookingId
    const myBookingsRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${attendeeToken}`);
    expect(myBookingsRes.status).toBe(200);
    const bookingsList = myBookingsRes.body.data.bookings as Array<{
      id: string;
      qrPayload: Record<string, unknown>;
    }>;

    const validQr = bookingsList.find(
      (b) => b.id === validBookingId
    )!.qrPayload;
    const cancelQr = bookingsList.find(
      (b) => b.id === cancelBookingId
    )!.qrPayload;
    const otherQr = bookingsList.find(
      (b) => b.id === otherBookingId
    )!.qrPayload;

    // Cancel cancelBookingId
    const cancelRes = await request(app)
      .post(`/api/bookings/${cancelBookingId}/cancel`)
      .set('Authorization', `Bearer ${attendeeToken}`);
    expect(cancelRes.status).toBe(200);

    // 1. Invalid/tampered QR rejected with 400 INVALID_QR_CODE
    const invalidRes = await request(app)
      .post('/api/staff/tickets/verify')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrData: JSON.stringify({ ...validQr, sig: 'tampered' }) });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe(ERRORS.INVALID_QR_CODE.errorCode);

    // 2. Ticket for unassigned event rejected with 403 STAFF_NOT_ASSIGNED_TO_EVENT
    const unassignedRes = await request(app)
      .post('/api/staff/tickets/verify')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrData: JSON.stringify(otherQr) });
    expect(unassignedRes.status).toBe(403);
    expect(unassignedRes.body.error.code).toBe(
      ERRORS.STAFF_NOT_ASSIGNED_TO_EVENT.errorCode
    );

    const unassignedCheckInRes = await request(app)
      .post('/api/staff/tickets/check-in')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrData: JSON.stringify(otherQr) });
    expect(unassignedCheckInRes.status).toBe(403);
    expect(unassignedCheckInRes.body.error.code).toBe(
      ERRORS.STAFF_NOT_ASSIGNED_TO_EVENT.errorCode
    );

    // 3. Cancelled booking returns cancelled status on verify & 409 on check-in
    const verifyCancelledRes = await request(app)
      .post('/api/staff/tickets/verify')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrData: JSON.stringify(cancelQr) });
    expect(verifyCancelledRes.status).toBe(200);
    expect(verifyCancelledRes.body.data.verificationStatus).toBe('cancelled');
    expect(verifyCancelledRes.body.data.canCheckIn).toBe(false);

    const checkInCancelledRes = await request(app)
      .post('/api/staff/tickets/check-in')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrData: JSON.stringify(cancelQr) });
    expect(checkInCancelledRes.status).toBe(409);
    expect(checkInCancelledRes.body.error.code).toBe(
      ERRORS.CHECK_IN_CANCELLED_BOOKING.errorCode
    );

    // 4. Valid ticket returns verificationStatus='valid' and attendee details
    const verifyValidRes = await request(app)
      .post('/api/staff/tickets/verify')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrData: JSON.stringify(validQr), eventId: assignedEvent.id });
    expect(verifyValidRes.status).toBe(200);
    expect(verifyValidRes.body.data.verificationStatus).toBe('valid');
    expect(verifyValidRes.body.data.canCheckIn).toBe(true);
    expect(verifyValidRes.body.data.booking).toMatchObject({
      bookingId: validBookingId,
      eventId: assignedEvent.id,
      attendeeName: 'M15 user',
      tickets: 2,
      status: 'confirmed',
      checkInStatus: 'not_checked_in',
    });

    // 5. Concurrent check-in attempts: exactly 1 succeeds, others get 409 BOOKING_ALREADY_CHECKED_IN
    const concurrentCheckIns = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post('/api/staff/tickets/check-in')
          .set('Authorization', `Bearer ${staffToken}`)
          .send({ qrData: JSON.stringify(validQr), eventId: assignedEvent.id })
      )
    );

    const successes = concurrentCheckIns.filter((r) => r.status === 200);
    const conflicts = concurrentCheckIns.filter((r) => r.status === 409);
    expect(successes).toHaveLength(1);
    expect(conflicts).toHaveLength(4);
    for (const conflict of conflicts) {
      expect(conflict.body.error.code).toBe(
        ERRORS.BOOKING_ALREADY_CHECKED_IN.errorCode
      );
    }

    expect(successes[0].body.data.booking).toMatchObject({
      bookingId: validBookingId,
      checkInStatus: 'checked_in',
      checkedInBy: staff.id,
    });
    expect(successes[0].body.data.booking.checkedInAt).toBeTruthy();

    // 6. Verify afterward reports already_checked_in
    const verifyAfterRes = await request(app)
      .post('/api/staff/tickets/verify')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrData: JSON.stringify(validQr) });
    expect(verifyAfterRes.status).toBe(200);
    expect(verifyAfterRes.body.data.verificationStatus).toBe(
      'already_checked_in'
    );
    expect(verifyAfterRes.body.data.canCheckIn).toBe(false);

    // 7. Assigned event summary reflects check-in counts
    const eventSummaryRes = await request(app)
      .get(`/api/staff/events/${assignedEvent.id}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(eventSummaryRes.status).toBe(200);
    expect(eventSummaryRes.body.data.event.checkedInBookingsCount).toBe(1);
    expect(eventSummaryRes.body.data.event.checkedInTicketsCount).toBe(2);

    // 8. Checked-in booking cannot be cancelled by attendee
    const cancelCheckedInRes = await request(app)
      .post(`/api/bookings/${validBookingId}/cancel`)
      .set('Authorization', `Bearer ${attendeeToken}`);
    expect(cancelCheckedInRes.status).toBe(409);
    expect(cancelCheckedInRes.body.error.code).toBe(
      ERRORS.CANNOT_CANCEL_CHECKED_IN_BOOKING.errorCode
    );

    // Verify adminId and attendeeId were used cleanly
    expect(adminId).toBeTruthy();
    expect(attendeeId).toBeTruthy();
  });
});
