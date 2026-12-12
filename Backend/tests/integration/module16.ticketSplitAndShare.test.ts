import 'dotenv/config';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import prisma from '../../src/config/database';
import { ERRORS } from '../../src/errors';

jest.setTimeout(90000);

describe('Module 16: Ticket Splitting, Sharing, Recipient Search & QR Check-In Integration', () => {
  const testSecret =
    process.env.JWT_SECRET || 'integration-test-jwt-secret-32-chars';

  const createdEventIds: string[] = [];
  const createdUserIds: string[] = [];

  let adminId: string;
  let adminToken: string;
  let staffId: string;
  let staffToken: string;
  let alice: { id: string; email: string; token: string };
  let bob: { id: string; email: string; token: string };
  let charlie: { id: string; email: string; token: string };
  let dave: { id: string; email: string; token: string };
  let eve: { id: string; email: string; token: string };

  const uniqueSuffix = () =>
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const futureDate = (daysAhead = 12) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

  async function seedUser(
    role: 'user' | 'admin' | 'event_staff',
    prefix: string
  ) {
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const user = await prisma.user.create({
      data: {
        name: `M16 ${prefix}`,
        email: `m16-${prefix}-${uniqueSuffix()}@example.com`,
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
    return { id: user.id, email: user.email, token };
  }

  async function createAssignedEvent(name: string) {
    const app = createApp();
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `M16-${uniqueSuffix()}`,
        name,
        venue: 'Grand Pavillion',
        category: 'concert',
        eventStart: futureDate().toISOString(),
        gstRate: 18,
        ticketClasses: [{ name: 'VIP', price: 1000, availableSeats: 100 }],
      });
    expect(res.status).toBe(201);
    const event = res.body.data.event as { id: string; eventCode: string };
    createdEventIds.push(event.id);

    await prisma.eventStaffAssignment.create({
      data: {
        staffId,
        eventId: event.id,
        assignedBy: adminId,
      },
    });

    return event;
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = testSecret;
    await prisma.$connect();

    const [
      adminSeed,
      staffSeed,
      aliceSeed,
      bobSeed,
      charlieSeed,
      daveSeed,
      eveSeed,
    ] = await Promise.all([
      seedUser('admin', 'admin'),
      seedUser('event_staff', 'staff'),
      seedUser('user', 'alice'),
      seedUser('user', 'bob'),
      seedUser('user', 'charlie'),
      seedUser('user', 'dave'),
      seedUser('user', 'eve'),
    ]);

    adminId = adminSeed.id;
    adminToken = adminSeed.token;
    staffId = staffSeed.id;
    staffToken = staffSeed.token;
    alice = aliceSeed;
    bob = bobSeed;
    charlie = charlieSeed;
    dave = daveSeed;
    eve = eveSeed;
  });

  afterAll(async () => {
    if (createdEventIds.length > 0) {
      await prisma.ticketTransfer.deleteMany({
        where: { eventId: { in: createdEventIds } },
      });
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

  it('splits tickets, preserves payment/GST, rotates QR codes, invalidates old QRs, supports re-sharing & staff check-in, and blocks cancellation after split', async () => {
    const app = createApp();
    const event = await createAssignedEvent('Split & Share Fest');

    // Alice books 3 VIP tickets (base 3000, GST 540, total 3540)
    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.data.booking.id as string;
    const originalTotalPrice = bookRes.body.data.booking.totalPrice as number;
    const originalGstAmount = bookRes.body.data.booking.gstAmount as number;

    // Fetch Alice's initial bookings & individual tickets
    const aliceInitialMe = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${alice.token}`);
    expect(aliceInitialMe.status).toBe(200);
    const aliceBookingBefore = aliceInitialMe.body.data.bookings.find(
      (b: { id: string }) => b.id === bookingId
    );
    expect(aliceBookingBefore.ownedTicketsCount).toBe(3);
    expect(aliceBookingBefore.sharedTicketsCount).toBe(0);
    expect(aliceBookingBefore.isSplit).toBe(false);
    expect(aliceBookingBefore.qrPayload).not.toBeNull();
    expect(aliceBookingBefore.ownedTickets).toHaveLength(3);

    const oldConsolidatedBookingQr = JSON.stringify(
      aliceBookingBefore.qrPayload
    );
    const ticket1 = aliceBookingBefore.ownedTickets[0];
    const ticket2 = aliceBookingBefore.ownedTickets[1];
    const ticket3 = aliceBookingBefore.ownedTickets[2];
    const preTransferTicket2Qr = JSON.stringify(ticket2.qrPayload);

    // Reject self-sharing, unregistered recipient, admin/staff recipient
    const selfShareRes = await request(app)
      .post(`/api/bookings/${bookingId}/split`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ ticketIds: [ticket2.id], recipientEmail: alice.email });
    expect(selfShareRes.status).toBe(400);
    expect(selfShareRes.body.error.code).toBe(
      ERRORS.SELF_SHARE_NOT_ALLOWED.errorCode
    );

    const unknownRecipientRes = await request(app)
      .post(`/api/bookings/${bookingId}/split`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({
        ticketIds: [ticket2.id],
        recipientEmail: 'nonexistent-user@example.com',
      });
    expect(unknownRecipientRes.status).toBe(404);
    expect(unknownRecipientRes.body.error.code).toBe(
      ERRORS.RECIPIENT_NOT_FOUND.errorCode
    );

    const staffRecipientRes = await request(app)
      .post(`/api/bookings/${bookingId}/split`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({
        ticketIds: [ticket2.id],
        recipientEmail: (
          await prisma.user.findUniqueOrThrow({ where: { id: staffId } })
        ).email,
      });
    expect(staffRecipientRes.status).toBe(400);
    expect(staffRecipientRes.body.error.code).toBe(
      ERRORS.INVALID_RECIPIENT_ROLE.errorCode
    );

    // Non-owner Bob cannot split Alice's ticket
    const nonOwnerSplitRes = await request(app)
      .post(`/api/bookings/${bookingId}/split`)
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ ticketIds: [ticket2.id], recipientEmail: charlie.email });
    expect(nonOwnerSplitRes.status).toBe(403);
    expect(nonOwnerSplitRes.body.error.code).toBe(
      ERRORS.TICKET_OWNERSHIP_REQUIRED.errorCode
    );

    // Alice splits ticket2 to Bob
    const splitToBobRes = await request(app)
      .post(`/api/bookings/${bookingId}/split`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({
        ticketIds: [ticket2.id],
        recipientEmail: `  ${bob.email.toUpperCase()} `,
      });
    expect(splitToBobRes.status).toBe(200);
    expect(splitToBobRes.body.data.remainingOwnedCount).toBe(2);
    expect(splitToBobRes.body.data.transfer).toMatchObject({
      bookingId,
      ticketCount: 1,
      status: 'accepted',
      sender: { id: alice.id, email: alice.email },
      recipient: { id: bob.id, email: bob.email },
      originalOwner: { id: alice.id, email: alice.email },
    });

    // Alice's booking payment & GST remain unchanged, ownedTicketsCount=2, old v1 booking QR invalidated
    const aliceAfterRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${alice.token}`);
    const aliceBookingAfter = aliceAfterRes.body.data.bookings.find(
      (b: { id: string }) => b.id === bookingId
    );
    expect(aliceBookingAfter.tickets).toBe(3);
    expect(aliceBookingAfter.totalPrice).toBe(originalTotalPrice);
    expect(aliceBookingAfter.gstAmount).toBe(originalGstAmount);
    expect(aliceBookingAfter.ownedTicketsCount).toBe(2);
    expect(aliceBookingAfter.sharedTicketsCount).toBe(1);
    expect(aliceBookingAfter.isSplit).toBe(true);
    expect(aliceBookingAfter.qrPayload).toBeNull();
    expect(aliceBookingAfter.qrCodeDataUrl).toBeNull();
    expect(aliceBookingAfter.ownedTickets).toHaveLength(2);
    expect(aliceBookingAfter.sharedTransfers).toHaveLength(1);

    // Cancelling a split booking is rejected
    const cancelSplitRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(cancelSplitRes.status).toBe(409);
    expect(cancelSplitRes.body.error.code).toBe(
      ERRORS.CANNOT_CANCEL_SPLIT_BOOKING.errorCode
    );

    // Bob sees received ticket in GET /api/bookings/me with new qrVersion=2
    const bobMeRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${bob.token}`);
    expect(bobMeRes.status).toBe(200);
    expect(bobMeRes.body.data.bookings).toHaveLength(0);
    expect(bobMeRes.body.data.receivedTicketGroups).toHaveLength(1);
    const bobGroup = bobMeRes.body.data.receivedTicketGroups[0];
    expect(bobGroup.originalOwner.email).toBe(alice.email);
    expect(bobGroup.sharedBy.email).toBe(alice.email);
    expect(bobGroup.ownedTickets).toHaveLength(1);
    const bobTicket2 = bobGroup.ownedTickets[0];
    expect(bobTicket2.id).toBe(ticket2.id);
    expect(bobTicket2.qrVersion).toBe(2);
    expect(bobTicket2.qrPayload.qrVersion).toBe(2);
    const bobTicket2Qr = JSON.stringify(bobTicket2.qrPayload);

    // Event Staff: old consolidated v1 booking QR and pre-transfer v2 QR are INVALIDATED
    const staleBookingQrRes = await request(app)
      .post('/api/staff/tickets/verify')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrData: oldConsolidatedBookingQr });
    expect(staleBookingQrRes.status).toBe(409);
    expect(staleBookingQrRes.body.error.code).toBe(
      ERRORS.QR_CODE_INVALIDATED.errorCode
    );

    const staleTicketQrRes = await request(app)
      .post('/api/staff/tickets/verify')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrData: preTransferTicket2Qr });
    expect(staleTicketQrRes.status).toBe(409);
    expect(staleTicketQrRes.body.error.code).toBe(
      ERRORS.QR_CODE_INVALIDATED.errorCode
    );

    // Bob re-shares ticket2 to Charlie!
    const bobReshareRes = await request(app)
      .post(`/api/bookings/${bookingId}/split`)
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ ticketIds: [ticket2.id], recipientEmail: charlie.email });
    expect(bobReshareRes.status).toBe(200);
    expect(bobReshareRes.body.data.remainingOwnedCount).toBe(0);

    // Bob's qrVersion=2 QR is now also invalidated!
    const bobStaleCheckInRes = await request(app)
      .post('/api/staff/tickets/check-in')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrData: bobTicket2Qr });
    expect(bobStaleCheckInRes.status).toBe(409);
    expect(bobStaleCheckInRes.body.error.code).toBe(
      ERRORS.QR_CODE_INVALIDATED.errorCode
    );

    // Charlie sees ticket2 with originalOwner=Alice and sharedBy=Bob, qrVersion=3
    const charlieMeRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${charlie.token}`);
    expect(charlieMeRes.body.data.receivedTicketGroups).toHaveLength(1);
    const charlieGroup = charlieMeRes.body.data.receivedTicketGroups[0];
    expect(charlieGroup.originalOwner.email).toBe(alice.email);
    expect(charlieGroup.sharedBy.email).toBe(bob.email);
    const charlieTicket2 = charlieGroup.ownedTickets[0];
    expect(charlieTicket2.qrVersion).toBe(3);

    // Event Staff verifies & checks in Charlie's ticket2 (shows Charlie as attendee!)
    const charlieQr = JSON.stringify(charlieTicket2.qrPayload);
    const verifyCharlieRes = await request(app)
      .post('/api/staff/tickets/verify')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrData: charlieQr });
    expect(verifyCharlieRes.status).toBe(200);
    expect(verifyCharlieRes.body.data.verificationStatus).toBe('valid');
    expect(verifyCharlieRes.body.data.booking.attendeeEmail).toBe(
      charlie.email
    );

    const checkInCharlieRes = await request(app)
      .post('/api/staff/tickets/check-in')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrData: charlieQr });
    expect(checkInCharlieRes.status).toBe(200);
    expect(checkInCharlieRes.body.data.booking.checkInStatus).toBe(
      'checked_in'
    );

    // Duplicate check-in on Charlie's ticket2 rejected
    const dupCheckInRes = await request(app)
      .post('/api/staff/tickets/check-in')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrData: charlieQr });
    expect(dupCheckInRes.status).toBe(409);
    expect(dupCheckInRes.body.error.code).toBe(
      ERRORS.BOOKING_ALREADY_CHECKED_IN.errorCode
    );

    // Event Staff checks in Alice's remaining ticket1 (seat 1)
    const aliceTicket1Qr = JSON.stringify(ticket1.qrPayload);
    const checkInAlice1Res = await request(app)
      .post('/api/staff/tickets/check-in')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrData: aliceTicket1Qr });
    expect(checkInAlice1Res.status).toBe(200);

    // Alice cannot share ticket1 after it has been checked in
    const shareCheckedInRes = await request(app)
      .post(`/api/bookings/${bookingId}/split`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ ticketIds: [ticket1.id], recipientEmail: dave.email });
    expect(shareCheckedInRes.status).toBe(409);
    expect(shareCheckedInRes.body.error.code).toBe(
      ERRORS.TICKET_INELIGIBLE_FOR_SPLIT.errorCode
    );

    // Concurrent split race on Alice's remaining un-checked-in ticket3: only 1 succeeds!
    const concurrentSplits = await Promise.all([
      request(app)
        .post(`/api/bookings/${bookingId}/split`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ ticketIds: [ticket3.id], recipientEmail: dave.email }),
      request(app)
        .post(`/api/bookings/${bookingId}/split`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ ticketIds: [ticket3.id], recipientEmail: eve.email }),
    ]);

    const splitSuccesses = concurrentSplits.filter((r) => r.status === 200);
    const splitFailures = concurrentSplits.filter((r) => r.status === 403);
    expect(splitSuccesses).toHaveLength(1);
    expect(splitFailures).toHaveLength(1);
    expect(splitFailures[0].body.error.code).toBe(
      ERRORS.TICKET_OWNERSHIP_REQUIRED.errorCode
    );
  });

  it('supports recipient search, returns last 3 unique recent recipients, and isolates transfer history per user', async () => {
    const app = createApp();
    const event = await createAssignedEvent('History & Search Show');

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 5 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.data.booking.id as string;

    const meRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${alice.token}`);
    const aliceTickets = meRes.body.data.bookings.find(
      (b: { id: string }) => b.id === bookingId
    ).ownedTickets;

    // Alice shares tickets sequentially to Bob, Charlie, Dave, Bob (again), Eve
    // Last 3 unique recipients should be: Eve, Bob, Dave
    const targets = [bob, charlie, dave, bob, eve];
    for (let i = 0; i < targets.length; i += 1) {
      const res = await request(app)
        .post(`/api/bookings/${bookingId}/split`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({
          ticketIds: [aliceTickets[i].id],
          recipientEmail: targets[i].email,
        });
      expect(res.status).toBe(200);
    }

    // Search recipients by partial email: excludes self (alice) and non-users (admin/staff)
    const searchRes = await request(app)
      .get('/api/tickets/recipients/search?q=m16-')
      .set('Authorization', `Bearer ${alice.token}`);
    expect(searchRes.status).toBe(200);
    const matchedEmails = (
      searchRes.body.data.recipients as Array<{ email: string }>
    ).map((r) => r.email);
    expect(matchedEmails).not.toContain(alice.email);
    expect(matchedEmails).toContain(bob.email);

    // Recent recipients returns last 3 unique recipients for Alice (Eve, Bob, Dave)
    const recentAliceRes = await request(app)
      .get('/api/tickets/recipients/recent')
      .set('Authorization', `Bearer ${alice.token}`);
    expect(recentAliceRes.status).toBe(200);
    const recentEmails = (
      recentAliceRes.body.data.recipients as Array<{ email: string }>
    ).map((r) => r.email);
    expect(recentEmails).toEqual([eve.email, bob.email, dave.email]);

    // Eve has never sent any tickets, so Eve's recent recipients is empty
    const recentEveRes = await request(app)
      .get('/api/tickets/recipients/recent')
      .set('Authorization', `Bearer ${eve.token}`);
    expect(recentEveRes.status).toBe(200);
    expect(recentEveRes.body.data.recipients).toEqual([]);

    // Transfer history isolation
    const [aliceSentRes, eveReceivedRes, daveReceivedRes] = await Promise.all([
      request(app)
        .get('/api/tickets/transfers/sent')
        .set('Authorization', `Bearer ${alice.token}`),
      request(app)
        .get('/api/tickets/transfers/received')
        .set('Authorization', `Bearer ${eve.token}`),
      request(app)
        .get('/api/tickets/transfers/received')
        .set('Authorization', `Bearer ${dave.token}`),
    ]);

    expect(aliceSentRes.status).toBe(200);
    expect(aliceSentRes.body.data.transfers.length).toBeGreaterThanOrEqual(5);

    expect(eveReceivedRes.status).toBe(200);
    expect(
      (
        eveReceivedRes.body.data.transfers as Array<{
          recipient: { id: string };
        }>
      ).every((t) => t.recipient.id === eve.id)
    ).toBe(true);

    expect(daveReceivedRes.status).toBe(200);
    expect(
      (
        daveReceivedRes.body.data.transfers as Array<{
          recipient: { id: string };
        }>
      ).every((t) => t.recipient.id === dave.id)
    ).toBe(true);
  });
});
