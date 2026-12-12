import { ERRORS } from '../../src/errors';
import { TicketQrService } from '../../src/modules/bookings/ticketQr.service';
import { TicketCheckInService } from '../../src/modules/staff/checkIn.service';
import { IStaffRepository } from '../../src/modules/staff/staff.repository';
import { VerifiedTicketBookingDetails } from '../../src/modules/staff/staff.types';

describe('TicketCheckInService (unit)', () => {
  let mockStaffRepository: jest.Mocked<IStaffRepository>;
  let qrService: TicketQrService;
  let checkInService: TicketCheckInService;

  const fixedNow = new Date('2026-12-12T12:00:00.000Z');
  const bookingId = '11111111-1111-4111-8111-111111111111';
  const eventId = '22222222-2222-4222-8222-222222222222';
  const staffId = '33333333-3333-4333-8333-333333333333';
  const ticketClassId = '44444444-4444-4444-8444-444444444444';

  const validBookingDetails: VerifiedTicketBookingDetails = {
    bookingId,
    eventId,
    eventCode: 'EVT-2027',
    eventName: 'Synth Night',
    venue: 'Main Arena',
    eventStart: new Date('2027-06-01T19:00:00.000Z'),
    attendeeName: 'Alice Attendee',
    attendeeEmail: 'alice@example.com',
    ticketClassId,
    ticketClassName: 'VIP',
    tickets: 2,
    totalPrice: 2360,
    currency: 'INR',
    status: 'confirmed',
    checkInStatus: 'not_checked_in',
    checkedInAt: null,
    checkedInBy: null,
    bookedAt: new Date('2026-12-10T09:00:00.000Z'),
    isSplit: false,
  };

  function makeSignedQrString(overrides: Partial<{ eventId: string }> = {}) {
    const payload = qrService.buildSignedQrPayload({
      bookingId,
      eventId: overrides.eventId ?? eventId,
      eventCode: 'EVT-2027',
      ticketClassId,
      ticketClassName: 'VIP',
      tickets: 2,
      bookedAt: new Date('2026-12-10T09:00:00.000Z'),
    });
    return JSON.stringify(payload);
  }

  function makeSignedIndividualQrString(
    overrides: Partial<{
      ticketId: string;
      qrVersion: number;
      seatNumber: number;
    }> = {}
  ) {
    const payload = qrService.buildSignedTicketQrPayload({
      ticketId: overrides.ticketId ?? '55555555-5555-4555-8555-555555555555',
      bookingId,
      eventId,
      eventCode: 'EVT-2027',
      ticketClassId,
      ticketClassName: 'VIP',
      seatNumber: overrides.seatNumber ?? 1,
      qrVersion: overrides.qrVersion ?? 2,
    });
    return JSON.stringify(payload);
  }

  beforeEach(() => {
    mockStaffRepository = {
      createStaffAccount: jest.fn(),
      findAllStaff: jest.fn(),
      findStaffById: jest.fn(),
      updateStaffAccount: jest.fn(),
      setStaffEventAssignments: jest.fn(),
      assignStaffToEvent: jest.fn(),
      unassignStaffFromEvent: jest.fn(),
      deleteStaffAccount: jest.fn(),
      findAssignedEventsForStaff: jest.fn(),
      findAssignedEventById: jest.fn(),
      isStaffAssignedToEvent: jest.fn(),
      findBookingForVerification: jest.fn(),
      findTicketForVerification: jest.fn(),
      checkInBookingAtomic: jest.fn(),
      checkInIndividualTicketAtomic: jest.fn(),
    };

    qrService = new TicketQrService(() => 'unit-test-qr-secret-32-chars');
    checkInService = new TicketCheckInService(
      mockStaffRepository,
      qrService,
      () => fixedNow
    );
  });

  describe('verifyTicket', () => {
    it('rejects malformed or tampered QR strings with INVALID_QR_CODE', async () => {
      await expect(
        checkInService.verifyTicket('not-json', staffId)
      ).rejects.toBe(ERRORS.INVALID_QR_CODE);

      const tampered = makeSignedQrString().replace(bookingId, staffId);
      await expect(checkInService.verifyTicket(tampered, staffId)).rejects.toBe(
        ERRORS.INVALID_QR_CODE
      );

      expect(
        mockStaffRepository.findBookingForVerification
      ).not.toHaveBeenCalled();
    });

    it('rejects verification when staff is not assigned to the booking event', async () => {
      mockStaffRepository.findBookingForVerification.mockResolvedValue(
        validBookingDetails
      );
      mockStaffRepository.isStaffAssignedToEvent.mockResolvedValue(false);

      await expect(
        checkInService.verifyTicket(makeSignedQrString(), staffId)
      ).rejects.toBe(ERRORS.STAFF_NOT_ASSIGNED_TO_EVENT);
    });

    it('returns valid status and canCheckIn=true for confirmed un-checked-in booking', async () => {
      mockStaffRepository.findBookingForVerification.mockResolvedValue(
        validBookingDetails
      );
      mockStaffRepository.isStaffAssignedToEvent.mockResolvedValue(true);

      const result = await checkInService.verifyTicket(
        makeSignedQrString(),
        staffId
      );

      expect(result).toEqual({
        verificationStatus: 'valid',
        canCheckIn: true,
        message: 'Ticket verified and ready for check-in.',
        booking: validBookingDetails,
      });
    });

    it('returns cancelled status and canCheckIn=false for cancelled bookings', async () => {
      const cancelled = {
        ...validBookingDetails,
        status: 'cancelled' as const,
      };
      mockStaffRepository.findBookingForVerification.mockResolvedValue(
        cancelled
      );
      mockStaffRepository.isStaffAssignedToEvent.mockResolvedValue(true);

      const result = await checkInService.verifyTicket(
        makeSignedQrString(),
        staffId
      );

      expect(result.verificationStatus).toBe('cancelled');
      expect(result.canCheckIn).toBe(false);
    });

    it('returns already_checked_in status and canCheckIn=false for checked-in bookings', async () => {
      const alreadyChecked = {
        ...validBookingDetails,
        checkInStatus: 'checked_in' as const,
        checkedInAt: new Date('2026-12-12T11:30:00.000Z'),
        checkedInBy: staffId,
      };
      mockStaffRepository.findBookingForVerification.mockResolvedValue(
        alreadyChecked
      );
      mockStaffRepository.isStaffAssignedToEvent.mockResolvedValue(true);

      const result = await checkInService.verifyTicket(
        makeSignedQrString(),
        staffId
      );

      expect(result.verificationStatus).toBe('already_checked_in');
      expect(result.canCheckIn).toBe(false);
    });
  });

  describe('checkInTicket', () => {
    it('delegates atomic check-in with timestamp and staffId for valid QR codes', async () => {
      const checkedIn: VerifiedTicketBookingDetails = {
        ...validBookingDetails,
        checkInStatus: 'checked_in',
        checkedInAt: fixedNow,
        checkedInBy: staffId,
      };
      mockStaffRepository.checkInBookingAtomic.mockResolvedValue(checkedIn);

      const result = await checkInService.checkInTicket(
        makeSignedQrString(),
        staffId
      );

      expect(mockStaffRepository.checkInBookingAtomic).toHaveBeenCalledWith({
        bookingId,
        eventId,
        staffId,
        now: fixedNow,
      });
      expect(result.booking.checkInStatus).toBe('checked_in');
      expect(result.booking.checkedInAt).toEqual(fixedNow);
      expect(result.booking.checkedInBy).toBe(staffId);
    });

    it('propagates BOOKING_ALREADY_CHECKED_IN and CHECK_IN_CANCELLED_BOOKING from atomic repo', async () => {
      mockStaffRepository.checkInBookingAtomic.mockRejectedValueOnce(
        ERRORS.BOOKING_ALREADY_CHECKED_IN
      );
      await expect(
        checkInService.checkInTicket(makeSignedQrString(), staffId)
      ).rejects.toBe(ERRORS.BOOKING_ALREADY_CHECKED_IN);

      mockStaffRepository.checkInBookingAtomic.mockRejectedValueOnce(
        ERRORS.CHECK_IN_CANCELLED_BOOKING
      );
      await expect(
        checkInService.checkInTicket(makeSignedQrString(), staffId)
      ).rejects.toBe(ERRORS.CHECK_IN_CANCELLED_BOOKING);
    });

    it('verifies and checks in v2 individual ticket QRs and rejects superseded QR versions or split booking v1 QRs', async () => {
      const ticketId = '55555555-5555-4555-8555-555555555555';
      mockStaffRepository.findBookingForVerification.mockResolvedValue({
        ...validBookingDetails,
        isSplit: true,
      });
      mockStaffRepository.isStaffAssignedToEvent.mockResolvedValue(true);

      await expect(
        checkInService.verifyTicket(makeSignedQrString(), staffId)
      ).rejects.toBe(ERRORS.QR_CODE_INVALIDATED);

      mockStaffRepository.findTicketForVerification.mockResolvedValue({
        ...validBookingDetails,
        ticketId,
        seatNumber: 1,
        qrVersion: 2,
        tickets: 1,
        attendeeName: 'Bob Recipient',
        attendeeEmail: 'bob@example.com',
      });

      // Stale QR version (qrVersion=1 when DB is at 2) rejected
      await expect(
        checkInService.verifyTicket(
          makeSignedIndividualQrString({ qrVersion: 1 }),
          staffId
        )
      ).rejects.toBe(ERRORS.QR_CODE_INVALIDATED);

      // Current QR version (qrVersion=2) verifies cleanly
      const verified = await checkInService.verifyTicket(
        makeSignedIndividualQrString({ qrVersion: 2 }),
        staffId
      );
      expect(verified.verificationStatus).toBe('valid');
      expect(verified.canCheckIn).toBe(true);
      expect(verified.booking.attendeeEmail).toBe('bob@example.com');
      expect(verified.booking.ticketId).toBe(ticketId);

      // Atomic individual ticket check-in
      mockStaffRepository.checkInIndividualTicketAtomic.mockResolvedValue({
        ...validBookingDetails,
        ticketId,
        seatNumber: 1,
        qrVersion: 2,
        tickets: 1,
        attendeeName: 'Bob Recipient',
        attendeeEmail: 'bob@example.com',
        checkInStatus: 'checked_in',
        checkedInAt: fixedNow,
        checkedInBy: staffId,
      });
      const checkedIn = await checkInService.checkInTicket(
        makeSignedIndividualQrString({ qrVersion: 2 }),
        staffId
      );
      expect(
        mockStaffRepository.checkInIndividualTicketAtomic
      ).toHaveBeenCalledWith({
        ticketId,
        bookingId,
        eventId,
        qrVersion: 2,
        staffId,
        now: fixedNow,
      });
      expect(checkedIn.booking.checkInStatus).toBe('checked_in');
    });
  });
});
