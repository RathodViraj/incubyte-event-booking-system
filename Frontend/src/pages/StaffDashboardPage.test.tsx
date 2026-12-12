import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../api/client';
import { staffApi } from '../api/staffApi';
import { AuthProvider } from '../features/auth/AuthContext';
import {
  clearAuthSession,
  saveAuthSession,
} from '../features/auth/authStorage';
import type {
  StaffAssignedEventSummary,
  TicketVerificationResponseData,
  VerifiedTicketBookingDetails,
} from '../types/api';
import { StaffDashboardPage } from './StaffDashboardPage';

function createStaffJwt(): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(
    JSON.stringify({
      sub: 'staff-1',
      email: 'staff@example.com',
      role: 'event_staff',
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  );
  return `${header}.${body}.sig`;
}

const assignedEvent: StaffAssignedEventSummary = {
  id: 'evt-1',
  eventCode: 'SONIC-2027',
  name: 'Sonic Live',
  venue: 'Main Arena',
  category: 'concert',
  eventStart: '2027-08-01T19:00:00.000Z',
  availableSeats: 45,
  totalCapacity: 50,
  bookedTickets: 5,
  confirmedBookingsCount: 2,
  checkedInBookingsCount: 0,
  confirmedTicketsCount: 5,
  checkedInTicketsCount: 0,
};

const sampleBookingDetails: VerifiedTicketBookingDetails = {
  bookingId: 'bkg-1',
  eventId: 'evt-1',
  eventCode: 'SONIC-2027',
  eventName: 'Sonic Live',
  venue: 'Main Arena',
  eventStart: '2027-08-01T19:00:00.000Z',
  attendeeName: 'Alice Attendee',
  attendeeEmail: 'alice@example.com',
  ticketClassId: 'tc-1',
  ticketClassName: 'VIP',
  tickets: 2,
  totalPrice: 2360,
  currency: 'INR',
  status: 'confirmed',
  checkInStatus: 'not_checked_in',
  checkedInAt: null,
  checkedInBy: null,
  bookedAt: '2026-12-11T10:00:00.000Z',
};

function renderStaffDashboard() {
  return render(
    <AuthProvider>
      <StaffDashboardPage />
    </AuthProvider>
  );
}

describe('StaffDashboardPage (Event Staff QR Scanner & Check-In)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    saveAuthSession({
      token: createStaffJwt(),
      user: {
        id: 'staff-1',
        name: 'Gate Staff',
        email: 'staff@example.com',
        role: 'event_staff',
        createdAt: '',
        updatedAt: '',
      },
    });
  });

  afterEach(() => {
    clearAuthSession();
  });

  it('displays only assigned events and supports verifying a valid ticket and marking atomic check-in once', async () => {
    const user = userEvent.setup();
    vi.spyOn(staffApi, 'getAssignedEvents').mockResolvedValue([assignedEvent]);

    const validVerification: TicketVerificationResponseData = {
      verificationStatus: 'valid',
      canCheckIn: true,
      message: 'Ticket verified and ready for check-in.',
      booking: sampleBookingDetails,
    };
    const verifySpy = vi
      .spyOn(staffApi, 'verifyTicket')
      .mockResolvedValue(validVerification);
    const checkInSpy = vi.spyOn(staffApi, 'checkInTicket').mockResolvedValue({
      message: 'Attendee checked in successfully.',
      booking: {
        ...sampleBookingDetails,
        checkInStatus: 'checked_in',
        checkedInAt: '2026-12-12T10:30:00.000Z',
        checkedInBy: 'staff-1',
      },
    });

    renderStaffDashboard();

    expect(await screen.findByText('Sonic Live')).toBeInTheDocument();
    expect(screen.getByText('SONIC-2027')).toBeInTheDocument();

    const qrInput = screen.getByLabelText(/qr payload/i);
    await user.click(qrInput);
    await user.paste('{"bookingId":"bkg-1"}');
    await user.click(screen.getByRole('button', { name: /verify ticket/i }));

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith('{"bookingId":"bkg-1"}', 'evt-1');
    });

    expect(await screen.findByText('Alice Attendee')).toBeInTheDocument();
    expect(screen.getByText('alice@example.com')).toBeInTheDocument();

    const checkInButton = screen.getByRole('button', { name: /check in/i });
    await user.click(checkInButton);

    await waitFor(() => {
      expect(checkInSpy).toHaveBeenCalledWith('{"bookingId":"bkg-1"}', 'evt-1');
    });

    expect(
      await screen.findByText(/attendee checked in successfully/i)
    ).toBeInTheDocument();
    // Repeated check-in button should no longer be available after check-in succeeds
    expect(
      screen.queryByRole('button', { name: /^check in$/i })
    ).not.toBeInTheDocument();
  });

  it('displays clear states for cancelled, already checked-in, and invalid QR tickets without allowing check-in', async () => {
    const user = userEvent.setup();
    vi.spyOn(staffApi, 'getAssignedEvents').mockResolvedValue([assignedEvent]);
    const verifySpy = vi
      .spyOn(staffApi, 'verifyTicket')
      .mockResolvedValueOnce({
        verificationStatus: 'cancelled',
        canCheckIn: false,
        message: 'This booking was cancelled and is not valid for entry.',
        booking: { ...sampleBookingDetails, status: 'cancelled' },
      })
      .mockResolvedValueOnce({
        verificationStatus: 'already_checked_in',
        canCheckIn: false,
        message: 'This ticket has already been checked in.',
        booking: {
          ...sampleBookingDetails,
          checkInStatus: 'checked_in',
          checkedInAt: '2026-12-12T09:00:00.000Z',
        },
      })
      .mockRejectedValueOnce(
        new ApiClientError('Invalid or tampered ticket QR code', 400, 50009)
      );

    renderStaffDashboard();
    await screen.findByText('Sonic Live');

    const qrInput = screen.getByLabelText(/qr payload/i);

    // Cancelled
    await user.type(qrInput, 'cancelled-qr');
    await user.click(screen.getByRole('button', { name: /verify ticket/i }));
    expect(
      await screen.findByText(/booking was cancelled/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^check in$/i })
    ).not.toBeInTheDocument();

    // Already checked in
    await user.clear(qrInput);
    await user.type(qrInput, 'used-qr');
    await user.click(screen.getByRole('button', { name: /verify ticket/i }));
    expect(
      await screen.findByText(/already been checked in/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^check in$/i })
    ).not.toBeInTheDocument();

    // Invalid QR
    await user.clear(qrInput);
    await user.type(qrInput, 'tampered-qr');
    await user.click(screen.getByRole('button', { name: /verify ticket/i }));
    expect(
      await screen.findByText(/invalid or tampered ticket qr code/i)
    ).toBeInTheDocument();
    expect(verifySpy).toHaveBeenCalledTimes(3);
  });

  it('requests camera permission before scanning and handles camera permission denial gracefully', async () => {
    const user = userEvent.setup();
    vi.spyOn(staffApi, 'getAssignedEvents').mockResolvedValue([assignedEvent]);

    const getUserMediaMock = vi
      .fn()
      .mockRejectedValue(
        new DOMException('Permission denied', 'NotAllowedError')
      );
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: getUserMediaMock },
    });

    renderStaffDashboard();
    await screen.findByText('Sonic Live');

    await user.click(
      screen.getByRole('button', { name: /start camera scan/i })
    );

    await waitFor(() => {
      expect(getUserMediaMock).toHaveBeenCalledWith({
        video: { facingMode: 'environment' },
      });
    });

    expect(
      await screen.findByText(/camera permission was denied/i)
    ).toBeInTheDocument();
  });
});
