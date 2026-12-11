import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bookingsApi } from '../api/bookingsApi';
import { ApiClientError } from '../api/client';
import { AuthProvider } from '../features/auth/AuthContext';
import {
  clearAuthSession,
  saveAuthSession,
} from '../features/auth/authStorage';
import * as ticketRenderer from '../features/bookings/ticketRenderer';
import { ThemeProvider } from '../features/theme/ThemeContext';
import type { Booking, DownloadableTicket } from '../types/api';
import { BookingsPage } from './BookingsPage';

function seedSession() {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(
    JSON.stringify({
      sub: 'user-1',
      email: 'ada@example.com',
      role: 'user',
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  );
  saveAuthSession({
    token: `${header}.${body}.sig`,
    user: {
      id: 'user-1',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'user',
      createdAt: '',
      updatedAt: '',
    },
  });
}

const upcomingConfirmedBooking: Booking = {
  id: 'bkg-1',
  userId: 'user-1',
  eventId: 'evt-1',
  ticketClassId: 'tc-1',
  ticketClassName: 'Gold',
  tickets: 2,
  unitPrice: 500,
  baseAmount: 1000,
  gstRate: 18,
  gstAmount: 180,
  totalPrice: 1180,
  currency: 'INR',
  status: 'confirmed',
  bookedAt: '2026-12-11T09:00:00.000Z',
  updatedAt: '2026-12-11T09:00:00.000Z',
  qrPayload: {
    v: 1,
    type: 'billet_ticket',
    bookingId: 'bkg-1',
    eventId: 'evt-1',
    eventCode: 'EVT-101',
    ticketClassId: 'tc-1',
    ticketClassName: 'Gold',
    tickets: 2,
    bookedAt: '2026-12-11T09:00:00.000Z',
    sig: 'c'.repeat(64),
  },
  qrCodeDataUrl: 'data:image/png;base64,iVBORw0KGgoUpcomingQR==',
  event: {
    id: 'evt-1',
    eventCode: 'EVT-101',
    name: 'Sonic Architecture Live',
    venue: 'Barbican Annex',
    category: 'music',
    eventStart: '2027-08-20T19:00:00.000Z',
    googleMapsUrl: 'https://maps.google.com/?q=Barbican+Annex',
    gstRate: 18,
    currency: 'INR',
    ticketPrice: 500,
    availableSeats: 20,
  },
};

const alreadyCancelledBooking: Booking = {
  ...upcomingConfirmedBooking,
  id: 'bkg-2',
  ticketClassName: 'Standard',
  tickets: 1,
  unitPrice: 40,
  baseAmount: 40,
  gstRate: 0,
  gstAmount: 0,
  totalPrice: 40,
  status: 'cancelled',
  qrPayload: null,
  qrCodeDataUrl: null,
  event: {
    ...upcomingConfirmedBooking.event!,
    id: 'evt-2',
    eventCode: 'EVT-202',
    name: 'Cancelled Design Workshop',
    ticketPrice: 40,
  },
};

const startedConfirmedBooking: Booking = {
  ...upcomingConfirmedBooking,
  id: 'bkg-3',
  ticketClassName: 'General',
  tickets: 3,
  unitPrice: 30,
  baseAmount: 90,
  gstRate: 0,
  gstAmount: 0,
  totalPrice: 90,
  status: 'confirmed',
  event: {
    ...upcomingConfirmedBooking.event!,
    id: 'evt-3',
    eventCode: 'EVT-303',
    name: 'Already Started Gala',
    eventStart: '2025-01-01T10:00:00.000Z',
    ticketPrice: 30,
  },
};

function renderBookingsPage() {
  return render(
    <MemoryRouter initialEntries={['/bookings']}>
      <ThemeProvider>
        <AuthProvider>
          <BookingsPage />
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('BookingsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    seedSession();
  });

  afterEach(() => {
    clearAuthSession();
  });

  it('displays user bookings with status, quantity, snapshotted total price, and event details', async () => {
    vi.spyOn(bookingsApi, 'getMyBookings').mockResolvedValue([
      upcomingConfirmedBooking,
      alreadyCancelledBooking,
      startedConfirmedBooking,
    ]);

    renderBookingsPage();

    expect(
      await screen.findByRole('heading', { name: /sonic architecture live/i })
    ).toBeInTheDocument();
    expect(screen.getByText('₹1,180.00')).toBeInTheDocument();
    expect(
      screen.getByText(/base ₹1,000\.00 \+ gst \(18%\) ₹180\.00/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/2 tickets · gold/i)).toBeInTheDocument();
    expect(
      screen.getAllByRole('link', { name: /barbican annex/i })[0]
    ).toHaveAttribute('href', 'https://maps.google.com/?q=Barbican+Annex');
    expect(
      screen.getByRole('heading', { name: /cancelled design workshop/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/cancellation closed/i)).toBeInTheDocument();
  });

  it('shows empty state when user has no bookings', async () => {
    vi.spyOn(bookingsApi, 'getMyBookings').mockResolvedValue([]);

    renderBookingsPage();

    expect(
      await screen.findByText(/no passes booked yet/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /browse upcoming events/i })
    ).toBeInTheDocument();
  });

  it('cancels a confirmed upcoming booking with inline confirmation and updates UI', async () => {
    const user = userEvent.setup();
    vi.spyOn(bookingsApi, 'getMyBookings').mockResolvedValue([
      upcomingConfirmedBooking,
    ]);
    const cancelSpy = vi.spyOn(bookingsApi, 'cancelBooking').mockResolvedValue({
      ...upcomingConfirmedBooking,
      status: 'cancelled',
    });

    renderBookingsPage();

    await screen.findByRole('heading', { name: /sonic architecture live/i });

    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    await user.click(
      screen.getByRole('button', { name: /confirm cancellation/i })
    );

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith('bkg-1');
    });

    expect(
      await screen.findByText(/booking cancelled and 2 seats restored/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /cancel booking/i })
    ).not.toBeInTheDocument();
  });

  it('displays server rejection message when cancellation fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(bookingsApi, 'getMyBookings').mockResolvedValue([
      upcomingConfirmedBooking,
    ]);
    vi.spyOn(bookingsApi, 'cancelBooking').mockRejectedValue(
      new ApiClientError(
        'Booking cannot be cancelled after the event has started',
        400,
        50005
      )
    );

    renderBookingsPage();
    await screen.findByRole('heading', { name: /sonic architecture live/i });

    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    await user.click(
      screen.getByRole('button', { name: /confirm cancellation/i })
    );

    expect(
      await screen.findByText(
        /booking cannot be cancelled after the event has started/i
      )
    ).toBeInTheDocument();
  });

  it('shows the gate QR code on My Bookings only for confirmed bookings and downloads one ticket image on click', async () => {
    const user = userEvent.setup();
    const tenTicketBooking: Booking = {
      ...upcomingConfirmedBooking,
      id: 'bkg-10',
      tickets: 10,
      baseAmount: 5000,
      gstAmount: 900,
      totalPrice: 5900,
      qrPayload: {
        ...upcomingConfirmedBooking.qrPayload!,
        bookingId: 'bkg-10',
        tickets: 10,
      },
      qrCodeDataUrl: 'data:image/png;base64,iVBORw0KGgoTenQR==',
    };

    const ticketPayload: DownloadableTicket = {
      bookingId: 'bkg-10',
      eventId: 'evt-1',
      eventCode: 'EVT-101',
      eventName: 'Sonic Architecture Live',
      venue: 'Barbican Annex',
      category: 'music',
      eventStart: '2027-08-20T19:00:00.000Z',
      googleMapsUrl: 'https://maps.google.com/?q=Barbican+Annex',
      bookedAt: '2026-12-11T09:00:00.000Z',
      status: 'confirmed',
      ticketClassId: 'tc-1',
      ticketClassName: 'Gold',
      tickets: 10,
      unitPrice: 500,
      baseAmount: 5000,
      gstRate: 18,
      gstAmount: 900,
      totalPrice: 5900,
      currency: 'INR',
      primaryImageUrl: '/api/uploads/events/evt-1/cover.png',
      qrPayload: tenTicketBooking.qrPayload!,
      qrCodeDataUrl: 'data:image/png;base64,iVBORw0KGgoTenQR==',
    };

    vi.spyOn(bookingsApi, 'getMyBookings').mockResolvedValue([
      tenTicketBooking,
      alreadyCancelledBooking,
    ]);
    const getTicketSpy = vi
      .spyOn(bookingsApi, 'getBookingTicket')
      .mockResolvedValue(ticketPayload);
    const downloadSpy = vi
      .spyOn(ticketRenderer, 'downloadTicketImage')
      .mockResolvedValue('billet-ticket-EVT-101-bkg-10.png');

    renderBookingsPage();

    const qrImg = await screen.findByAltText(/entry pass qr code/i);
    expect(qrImg).toHaveAttribute(
      'src',
      'data:image/png;base64,iVBORw0KGgoTenQR=='
    );
    expect(screen.getAllByAltText(/entry pass qr code/i)).toHaveLength(1);
    expect(
      screen.getAllByRole('button', { name: /download ticket/i })
    ).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: /download ticket/i }));

    await waitFor(() => {
      expect(getTicketSpy).toHaveBeenCalledWith('bkg-10');
      expect(downloadSpy).toHaveBeenCalledTimes(1);
      expect(downloadSpy).toHaveBeenCalledWith(ticketPayload);
    });

    expect(
      await screen.findByText(/downloaded ticket pass.*10 tickets/i)
    ).toBeInTheDocument();
  });

  it('displays an error alert if the ticket download API rejects an unauthorized request', async () => {
    const user = userEvent.setup();
    vi.spyOn(bookingsApi, 'getMyBookings').mockResolvedValue([
      upcomingConfirmedBooking,
    ]);
    vi.spyOn(bookingsApi, 'getBookingTicket').mockRejectedValue(
      new ApiClientError(
        'Only the booking owner can perform this action',
        403,
        50006
      )
    );

    renderBookingsPage();
    await screen.findByRole('heading', { name: /sonic architecture live/i });

    await user.click(screen.getByRole('button', { name: /download ticket/i }));

    expect(
      await screen.findByText(/only the booking owner can perform this action/i)
    ).toBeInTheDocument();
  });
});
