import { ERRORS } from '../../src/errors';
import { TicketQrService } from '../../src/modules/bookings/ticketQr.service';
import { ITicketSplitRepository } from '../../src/modules/tickets/ticketSplit.repository';
import { TicketSplitService } from '../../src/modules/tickets/ticketSplit.service';
import { TicketTransferRecord } from '../../src/modules/tickets/ticketSplit.types';

describe('TicketSplitService (unit)', () => {
  let mockRepo: jest.Mocked<ITicketSplitRepository>;
  let qrService: TicketQrService;
  let service: TicketSplitService;

  const fixedNow = new Date('2026-12-12T12:00:00.000Z');
  const bookingId = '11111111-1111-4111-8111-111111111111';
  const eventId = '22222222-2222-4222-8222-222222222222';
  const senderId = '33333333-3333-4333-8333-333333333333';
  const recipientId = '44444444-4444-4444-8444-444444444444';
  const ticketA = '55555555-5555-4555-8555-555555555555';
  const ticketB = '66666666-6666-4666-8666-666666666666';

  const sampleTransfer: TicketTransferRecord = {
    id: '77777777-7777-4777-8777-777777777777',
    bookingId,
    eventId,
    event: {
      id: eventId,
      eventCode: 'EVT-101',
      name: 'Live Night',
      venue: 'Arena',
      category: 'concert',
      eventStart: new Date('2027-05-01T19:00:00.000Z'),
      googleMapsUrl: null,
      gstRate: 18,
      currency: 'INR',
      ticketPrice: 500,
      availableSeats: 40,
    },
    ticketClassName: 'VIP',
    ticketCount: 2,
    status: 'accepted',
    transferredAt: fixedNow,
    sender: { id: senderId, name: 'Alice', email: 'alice@example.com' },
    recipient: { id: recipientId, name: 'Bob', email: 'bob@example.com' },
    originalOwner: { id: senderId, name: 'Alice', email: 'alice@example.com' },
    tickets: [
      { ticketId: ticketA, seatNumber: 1 },
      { ticketId: ticketB, seatNumber: 2 },
    ],
  };

  beforeEach(() => {
    mockRepo = {
      splitTicketsAtomic: jest.fn(),
      searchRecipients: jest.fn(),
      findRecentRecipients: jest.fn(),
      findSentTransfers: jest.fn(),
      findReceivedTransfers: jest.fn(),
      findOwnedTicketsByBookingIds: jest.fn(),
      findTransfersByBookingIds: jest.fn(),
      findReceivedTicketsForUser: jest.fn(),
      findOwnedTicketPassById: jest.fn(),
    };
    qrService = new TicketQrService(() => 'unit-test-qr-secret-32-chars');
    service = new TicketSplitService(mockRepo, qrService, () => fixedNow);
  });

  it('rejects empty ticket selection with INVALID_SPLIT_SELECTION', async () => {
    await expect(
      service.splitTickets(
        bookingId,
        senderId,
        'alice@example.com',
        [],
        'bob@example.com'
      )
    ).rejects.toBe(ERRORS.INVALID_SPLIT_SELECTION);

    expect(mockRepo.splitTicketsAtomic).not.toHaveBeenCalled();
  });

  it('rejects self-sharing before calling repository', async () => {
    await expect(
      service.splitTickets(
        bookingId,
        senderId,
        'Alice@Example.com',
        [ticketA],
        '  alice@example.com '
      )
    ).rejects.toBe(ERRORS.SELF_SHARE_NOT_ALLOWED);

    expect(mockRepo.splitTicketsAtomic).not.toHaveBeenCalled();
  });

  it('deduplicates ticketIds and delegates atomic split with normalized recipient email', async () => {
    mockRepo.splitTicketsAtomic.mockResolvedValue({
      transfer: sampleTransfer,
      remainingOwnedCount: 1,
    });

    const result = await service.splitTickets(
      bookingId,
      senderId,
      'alice@example.com',
      [ticketA, ticketB, ticketA],
      '  BOB@Example.com '
    );

    expect(mockRepo.splitTicketsAtomic).toHaveBeenCalledWith({
      bookingId,
      senderId,
      ticketIds: [ticketA, ticketB],
      recipientEmail: 'bob@example.com',
      now: fixedNow,
    });
    expect(result.transfer).toEqual(sampleTransfer);
    expect(result.remainingOwnedCount).toBe(1);
  });

  it('caps recent recipients to 3 and delegates recipient search excluding current user', async () => {
    mockRepo.searchRecipients.mockResolvedValue([
      { id: recipientId, name: 'Bob', email: 'bob@example.com' },
    ]);
    mockRepo.findRecentRecipients.mockResolvedValue([
      {
        id: recipientId,
        name: 'Bob',
        email: 'bob@example.com',
        lastSharedAt: fixedNow,
      },
    ]);

    const matches = await service.searchRecipients('bob', senderId, 8);
    expect(mockRepo.searchRecipients).toHaveBeenCalledWith('bob', senderId, 8);
    expect(matches).toHaveLength(1);

    const recent = await service.getRecentRecipients(senderId);
    expect(mockRepo.findRecentRecipients).toHaveBeenCalledWith(senderId, 3);
    expect(recent).toHaveLength(1);
  });

  it('attaches unique v2 individual QR bundles for received tickets owned by the user', async () => {
    mockRepo.findReceivedTicketsForUser.mockResolvedValue([
      {
        id: ticketA,
        bookingId,
        eventId,
        originalOwnerId: senderId,
        currentOwnerId: recipientId,
        seatNumber: 1,
        qrVersion: 2,
        status: 'confirmed',
        checkInStatus: 'not_checked_in',
        checkedInAt: null,
        checkedInBy: null,
        ticketClassId: 'tc-1',
        ticketClassName: 'VIP',
        bookedAt: fixedNow,
        event: sampleTransfer.event,
        originalOwner: sampleTransfer.originalOwner,
        sharedBy: sampleTransfer.sender,
        transferredAt: fixedNow,
        transferStatus: 'accepted',
      },
    ]);

    const groups = await service.getReceivedTicketGroups(recipientId);
    expect(groups).toHaveLength(1);
    expect(groups[0].ownedTickets).toHaveLength(1);
    expect(groups[0].ownedTickets[0].qrPayload).toMatchObject({
      v: 2,
      type: 'billet_individual_ticket',
      ticketId: ticketA,
      seatNumber: 1,
      qrVersion: 2,
    });
    expect(groups[0].ownedTickets[0].qrCodeDataUrl).toMatch(
      /^data:image\/png;base64,/
    );
  });
});
