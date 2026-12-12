import { ERRORS } from '../../errors';
import { TicketQrService } from '../bookings/ticketQr.service';
import { IStaffRepository } from './staff.repository';
import {
  CheckInBookingResult,
  TicketVerificationResponse,
} from './staff.types';

/**
 * Handles cryptographic QR verification and atomic attendance check-in for Event Staff.
 */
export class TicketCheckInService {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly ticketQrService: TicketQrService = new TicketQrService(),
    private readonly nowProvider: () => Date = () => new Date()
  ) {}

  async verifyTicket(
    qrData: string,
    staffId: string,
    expectedEventId?: string
  ): Promise<TicketVerificationResponse> {
    const payload = this.ticketQrService.verifyQrPayload(qrData);
    if (!payload) {
      throw ERRORS.INVALID_QR_CODE;
    }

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

    if (booking.status === 'cancelled') {
      return {
        verificationStatus: 'cancelled',
        canCheckIn: false,
        message: 'This booking was cancelled and is not valid for entry.',
        booking,
      };
    }

    if (booking.checkInStatus === 'checked_in') {
      return {
        verificationStatus: 'already_checked_in',
        canCheckIn: false,
        message: 'This ticket has already been checked in.',
        booking,
      };
    }

    return {
      verificationStatus: 'valid',
      canCheckIn: true,
      message: 'Ticket verified and ready for check-in.',
      booking,
    };
  }

  async checkInTicket(
    qrData: string,
    staffId: string,
    expectedEventId?: string
  ): Promise<CheckInBookingResult> {
    const payload = this.ticketQrService.verifyQrPayload(qrData);
    if (!payload) {
      throw ERRORS.INVALID_QR_CODE;
    }

    if (expectedEventId && payload.eventId !== expectedEventId) {
      const isAssigned = await this.staffRepository.isStaffAssignedToEvent(
        staffId,
        payload.eventId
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

    const booking = await this.staffRepository.checkInBookingAtomic({
      bookingId: payload.bookingId,
      eventId: payload.eventId,
      staffId,
      now: this.nowProvider(),
    });

    return {
      booking,
      message: 'Attendee checked in successfully.',
    };
  }
}
