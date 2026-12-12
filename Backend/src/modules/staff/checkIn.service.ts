import { ERRORS } from '../../errors';
import { TicketQrService } from '../bookings/ticketQr.service';
import { IStaffRepository } from './staff.repository';
import {
  CheckInBookingResult,
  TicketVerificationResponse,
  VerifiedTicketBookingDetails,
} from './staff.types';

/**
 * Handles cryptographic QR verification and atomic attendance check-in for Event Staff.
 * Supports both unsplit booking QR passes (v1) and individual transferable ticket passes (v2).
 */
export class TicketCheckInService {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly ticketQrService: TicketQrService = new TicketQrService(),
    private readonly nowProvider: () => Date = () => new Date()
  ) {}

  private buildVerificationResponse(
    details: VerifiedTicketBookingDetails
  ): TicketVerificationResponse {
    if (details.status === 'cancelled') {
      return {
        verificationStatus: 'cancelled',
        canCheckIn: false,
        message: 'This booking was cancelled and is not valid for entry.',
        booking: details,
      };
    }

    if (details.checkInStatus === 'checked_in') {
      return {
        verificationStatus: 'already_checked_in',
        canCheckIn: false,
        message: 'This ticket has already been checked in.',
        booking: details,
      };
    }

    return {
      verificationStatus: 'valid',
      canCheckIn: true,
      message: 'Ticket verified and ready for check-in.',
      booking: details,
    };
  }

  async verifyTicket(
    qrData: string,
    staffId: string,
    expectedEventId?: string
  ): Promise<TicketVerificationResponse> {
    const verified = this.ticketQrService.verifyAnyQrPayload(qrData);
    if (!verified) {
      throw ERRORS.INVALID_QR_CODE;
    }

    if (verified.kind === 'ticket') {
      const payload = verified.payload;
      const ticketDetails =
        await this.staffRepository.findTicketForVerification(payload.ticketId);
      if (!ticketDetails) {
        throw ERRORS.TICKET_NOT_FOUND;
      }

      if (
        ticketDetails.eventId !== payload.eventId ||
        ticketDetails.bookingId !== payload.bookingId
      ) {
        throw ERRORS.INVALID_QR_CODE;
      }

      const isAssigned = await this.staffRepository.isStaffAssignedToEvent(
        staffId,
        ticketDetails.eventId
      );
      if (!isAssigned) {
        throw ERRORS.STAFF_NOT_ASSIGNED_TO_EVENT;
      }

      if (expectedEventId && ticketDetails.eventId !== expectedEventId) {
        throw ERRORS.INVALID_QR_CODE.withDetails([
          {
            field: 'eventId',
            message: 'Scanned ticket belongs to a different event',
          },
        ]);
      }

      if (ticketDetails.qrVersion !== payload.qrVersion) {
        throw ERRORS.QR_CODE_INVALIDATED;
      }

      return this.buildVerificationResponse(ticketDetails);
    }

    const payload = verified.payload;
    const booking = await this.staffRepository.findBookingForVerification(
      payload.bookingId
    );
    if (!booking) {
      throw ERRORS.BOOKING_NOT_FOUND;
    }

    if (booking.eventId !== payload.eventId) {
      throw ERRORS.INVALID_QR_CODE;
    }

    const isAssigned = await this.staffRepository.isStaffAssignedToEvent(
      staffId,
      booking.eventId
    );
    if (!isAssigned) {
      throw ERRORS.STAFF_NOT_ASSIGNED_TO_EVENT;
    }

    if (expectedEventId && booking.eventId !== expectedEventId) {
      throw ERRORS.INVALID_QR_CODE.withDetails([
        {
          field: 'eventId',
          message: 'Scanned ticket belongs to a different event',
        },
      ]);
    }

    if (booking.isSplit) {
      throw ERRORS.QR_CODE_INVALIDATED;
    }

    return this.buildVerificationResponse(booking);
  }

  async checkInTicket(
    qrData: string,
    staffId: string,
    expectedEventId?: string
  ): Promise<CheckInBookingResult> {
    const verified = this.ticketQrService.verifyAnyQrPayload(qrData);
    if (!verified) {
      throw ERRORS.INVALID_QR_CODE;
    }

    const payloadEventId = verified.payload.eventId;
    if (expectedEventId && payloadEventId !== expectedEventId) {
      const isAssigned = await this.staffRepository.isStaffAssignedToEvent(
        staffId,
        payloadEventId
      );
      if (!isAssigned) {
        throw ERRORS.STAFF_NOT_ASSIGNED_TO_EVENT;
      }
      throw ERRORS.INVALID_QR_CODE.withDetails([
        {
          field: 'eventId',
          message: 'Scanned ticket belongs to a different event',
        },
      ]);
    }

    if (verified.kind === 'ticket') {
      const booking = await this.staffRepository.checkInIndividualTicketAtomic({
        ticketId: verified.payload.ticketId,
        bookingId: verified.payload.bookingId,
        eventId: verified.payload.eventId,
        qrVersion: verified.payload.qrVersion,
        staffId,
        now: this.nowProvider(),
      });

      return {
        booking,
        message: 'Attendee checked in successfully.',
      };
    }

    const booking = await this.staffRepository.checkInBookingAtomic({
      bookingId: verified.payload.bookingId,
      eventId: verified.payload.eventId,
      staffId,
      now: this.nowProvider(),
    });

    return {
      booking,
      message: 'Attendee checked in successfully.',
    };
  }
}
