import { ERRORS } from '../../src/errors';
import { IBookingRepository } from '../../src/modules/bookings/booking.repository';
import { BookingWithEventEntity } from '../../src/modules/bookings/booking.types';
import { TicketService } from '../../src/modules/bookings/ticket.service';
import { TicketQrService } from '../../src/modules/bookings/ticketQr.service';
import { IEventImageRepository } from '../../src/modules/events/eventImage.repository';
import { IImageStorageProvider } from '../../src/modules/storage/imageStorage.types';

describe('TicketQrService & TicketService (unit)', () => {
  const testSecret = 'ticket-qr-unit-test-secret-32-chars';
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const otherUserId = '22222222-2222-4222-8222-222222222222';
  const bookingId = '33333333-3333-4333-8333-333333333333';
  const eventId = '44444444-4444-4444-8444-444444444444';
  const ticketClassId = '55555555-5555-4555-8555-555555555555';

  let mockBookingRepository: jest.Mocked<IBookingRepository>;
  let mockEventImageRepository: jest.Mocked<IEventImageRepository>;
  let mockStorageProvider: jest.Mocked<IImageStorageProvider>;
  let qrService: TicketQrService;
  let ticketService: TicketService;

  const baseBooking: BookingWithEventEntity = {
    id: bookingId,
    userId: ownerId,
    eventId,
    ticketClassId,
    ticketClassName: 'VIP Front Row',
    tickets: 10,
    unitPrice: 1500,
    baseAmount: 15000,
    gstRate: 18,
    gstAmount: 2700,
    totalPrice: 17700,
    currency: 'INR',
    status: 'confirmed',
    checkInStatus: 'not_checked_in',
    checkedInAt: null,
    checkedInBy: null,
    bookedAt: new Date('2026-12-11T10:15:00.000Z'),
    updatedAt: new Date('2026-12-11T10:15:00.000Z'),
    event: {
      id: eventId,
      eventCode: 'SONIC-2027',
      name: 'Sonic Architecture Live',
      venue: 'Royal Albert Hall, London',
      category: 'concert',
      eventStart: new Date('2027-08-20T19:00:00.000Z'),
      googleMapsUrl: 'https://maps.google.com/?q=Royal+Albert+Hall',
      gstRate: 18,
      currency: 'INR',
      ticketPrice: 1500,
      availableSeats: 40,
    },
  };

  beforeEach(() => {
    mockBookingRepository = {
      createBookingAtomic: jest.fn(),
      cancelBookingAtomic: jest.fn(),
      findByUserId: jest.fn(),
      findByIdWithEvent: jest.fn(),
    };

    mockEventImageRepository = {
      findByEventId: jest.fn(),
      findPrimaryByEventId: jest.fn(),
      findById: jest.fn(),
      countByEventId: jest.fn(),
      createMany: jest.fn(),
      replaceImage: jest.fn(),
      setPrimaryImage: jest.fn(),
      deleteImage: jest.fn(),
    };

    mockStorageProvider = {
      save: jest.fn(),
      delete: jest.fn(),
      getPublicUrl: jest.fn((key: string) => `/api/uploads/${key}`),
    };

    qrService = new TicketQrService(() => testSecret);
    ticketService = new TicketService(
      mockBookingRepository,
      mockEventImageRepository,
      mockStorageProvider,
      qrService
    );
  });

  describe('TicketQrService', () => {
    it('builds a signed QR payload with no sensitive user information and verifies it cleanly', () => {
      const payload = qrService.buildSignedQrPayload({
        bookingId,
        eventId,
        eventCode: 'SONIC-2027',
        ticketClassId,
        ticketClassName: 'VIP Front Row',
        tickets: 10,
        bookedAt: baseBooking.bookedAt,
      });

      const raw = JSON.stringify(payload);
      expect(raw).not.toContain(ownerId);
      expect(raw).not.toContain('email');
      expect(raw).not.toContain('password');

      expect(payload).toMatchObject({
        v: 1,
        type: 'billet_ticket',
        bookingId,
        eventId,
        eventCode: 'SONIC-2027',
        ticketClassId,
        ticketClassName: 'VIP Front Row',
        tickets: 10,
        bookedAt: '2026-12-11T10:15:00.000Z',
      });
      expect(typeof payload.sig).toBe('string');
      expect(payload.sig.length).toBeGreaterThanOrEqual(32);

      expect(qrService.verifyQrPayload(raw)).toEqual(payload);
    });

    it('rejects tampered or malformed QR payloads', () => {
      const payload = qrService.buildSignedQrPayload({
        bookingId,
        eventId,
        eventCode: 'SONIC-2027',
        ticketClassId,
        ticketClassName: 'VIP Front Row',
        tickets: 2,
        bookedAt: baseBooking.bookedAt,
      });

      const tamperedTickets = JSON.stringify({ ...payload, tickets: 99 });
      const tamperedEvent = JSON.stringify({
        ...payload,
        eventId: '99999999-9999-4999-8999-999999999999',
      });
      const tamperedSig = JSON.stringify({ ...payload, sig: '0'.repeat(64) });

      expect(qrService.verifyQrPayload(tamperedTickets)).toBeNull();
      expect(qrService.verifyQrPayload(tamperedEvent)).toBeNull();
      expect(qrService.verifyQrPayload(tamperedSig)).toBeNull();
      expect(qrService.verifyQrPayload('not-valid-json')).toBeNull();
    });

    it('generates an identical QR code data URL for the same booking across calls', async () => {
      const bundleA = await qrService.generateBookingQrBundle({
        bookingId,
        eventId,
        eventCode: baseBooking.event.eventCode,
        ticketClassId,
        ticketClassName: baseBooking.ticketClassName,
        tickets: baseBooking.tickets,
        bookedAt: baseBooking.bookedAt,
      });
      const bundleB = await qrService.generateBookingQrBundle({
        bookingId,
        eventId,
        eventCode: baseBooking.event.eventCode,
        ticketClassId,
        ticketClassName: baseBooking.ticketClassName,
        tickets: baseBooking.tickets,
        bookedAt: baseBooking.bookedAt,
      });

      expect(bundleA.qrCodeDataUrl.startsWith('data:image/png;base64,')).toBe(
        true
      );
      expect(bundleA.qrPayload).toEqual(bundleB.qrPayload);
      expect(bundleA.qrCodeDataUrl).toBe(bundleB.qrCodeDataUrl);
    });

    it('signs and verifies v2 individual ticket QR payloads without exposing user PII', async () => {
      const ticketId = '55555555-5555-4555-8555-555555555555';
      const bundle = await qrService.generateIndividualTicketQrBundle({
        ticketId,
        bookingId,
        eventId,
        eventCode: 'SONIC-2027',
        ticketClassId,
        ticketClassName: 'VIP Front Row',
        seatNumber: 2,
        qrVersion: 2,
      });

      expect(bundle.qrPayload).toMatchObject({
        v: 2,
        type: 'billet_individual_ticket',
        ticketId,
        bookingId,
        eventId,
        eventCode: 'SONIC-2027',
        ticketClassId,
        ticketClassName: 'VIP Front Row',
        seatNumber: 2,
        qrVersion: 2,
      });
      expect(JSON.stringify(bundle.qrPayload)).not.toContain(ownerId);
      expect(bundle.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);

      const verified = qrService.verifyAnyQrPayload(
        JSON.stringify(bundle.qrPayload)
      );
      expect(verified).toEqual({
        kind: 'ticket',
        payload: bundle.qrPayload,
      });

      const tampered = { ...bundle.qrPayload, qrVersion: 1 };
      expect(qrService.verifyAnyQrPayload(JSON.stringify(tampered))).toBeNull();
    });
  });

  describe('TicketService', () => {
    it('returns a single downloadable ticket DTO with primary image, pricing breakdown, and verifiable QR', async () => {
      mockBookingRepository.findByIdWithEvent.mockResolvedValue(baseBooking);
      mockEventImageRepository.findPrimaryByEventId.mockResolvedValue({
        id: 'img-1',
        eventId,
        storageKey: 'events/evt/cover.png',
        originalFilename: 'cover.png',
        mimeType: 'image/png',
        sizeBytes: 1024,
        isPrimary: true,
        sortOrder: 0,
        createdAt: new Date('2026-12-10T10:00:00.000Z'),
        updatedAt: new Date('2026-12-10T10:00:00.000Z'),
      });

      const ticket = await ticketService.getDownloadableTicket(
        bookingId,
        ownerId
      );

      expect(ticket).toMatchObject({
        bookingId,
        eventId,
        eventCode: 'SONIC-2027',
        eventName: 'Sonic Architecture Live',
        venue: 'Royal Albert Hall, London',
        category: 'concert',
        googleMapsUrl: 'https://maps.google.com/?q=Royal+Albert+Hall',
        status: 'confirmed',
        ticketClassId,
        ticketClassName: 'VIP Front Row',
        tickets: 10,
        unitPrice: 1500,
        baseAmount: 15000,
        gstRate: 18,
        gstAmount: 2700,
        totalPrice: 17700,
        currency: 'INR',
        primaryImageUrl: '/api/uploads/events/evt/cover.png',
      });
      expect(ticket.qrCodeDataUrl.startsWith('data:image/png;base64,')).toBe(
        true
      );
      expect(
        qrService.verifyQrPayload(JSON.stringify(ticket.qrPayload))
      ).toEqual(ticket.qrPayload);
    });

    it('returns null primaryImageUrl when event has no uploaded primary image', async () => {
      mockBookingRepository.findByIdWithEvent.mockResolvedValue(baseBooking);
      mockEventImageRepository.findPrimaryByEventId.mockResolvedValue(null);

      const ticket = await ticketService.getDownloadableTicket(
        bookingId,
        ownerId
      );

      expect(ticket.primaryImageUrl).toBeNull();
    });

    it('throws BOOKING_NOT_FOUND when booking does not exist', async () => {
      mockBookingRepository.findByIdWithEvent.mockResolvedValue(null);

      await expect(
        ticketService.getDownloadableTicket(bookingId, ownerId)
      ).rejects.toMatchObject({
        errorCode: ERRORS.BOOKING_NOT_FOUND.errorCode,
        statusCode: 404,
      });
    });

    it('throws BOOKING_OWNERSHIP_REQUIRED when requester is not the booking owner', async () => {
      mockBookingRepository.findByIdWithEvent.mockResolvedValue(baseBooking);

      await expect(
        ticketService.getDownloadableTicket(bookingId, otherUserId)
      ).rejects.toMatchObject({
        errorCode: ERRORS.BOOKING_OWNERSHIP_REQUIRED.errorCode,
        statusCode: 403,
      });
    });

    it('throws TICKET_UNAVAILABLE_FOR_CANCELLED_BOOKING when booking is cancelled', async () => {
      mockBookingRepository.findByIdWithEvent.mockResolvedValue({
        ...baseBooking,
        status: 'cancelled',
      });

      await expect(
        ticketService.getDownloadableTicket(bookingId, ownerId)
      ).rejects.toMatchObject({
        errorCode: ERRORS.TICKET_UNAVAILABLE_FOR_CANCELLED_BOOKING.errorCode,
        statusCode: 409,
      });
    });
  });
});
