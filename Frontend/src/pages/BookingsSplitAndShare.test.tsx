import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bookingsApi } from '../api/bookingsApi';
import { ticketsApi } from '../api/ticketsApi';
import { AuthProvider } from '../features/auth/AuthContext';
import {
  clearAuthSession,
  saveAuthSession,
} from '../features/auth/authStorage';
import { ThemeProvider } from '../features/theme/ThemeContext';
import type {
  Booking,
  ReceivedTicketGroup,
  TicketTransferRecord,
} from '../types/api';
import { BookingsPage } from './BookingsPage';

function seedSession(email = 'ada@example.com', id = 'user-1') {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(
    JSON.stringify({
      sub: id,
      email,
      role: 'user',
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  );
  saveAuthSession({
    token: `${header}.${body}.sig`,
    user: {
      id,
      name: 'Ada Lovelace',
      email,
      role: 'user',
      createdAt: '',
      updatedAt: '',
    },
  });
}

const multiTicketBooking: Booking = {
  id: 'bkg-1',
  userId: 'user-1',
  eventId: 'evt-1',
  ticketClassId: 'tc-1',
  ticketClassName: 'VIP',
  tickets: 2,
  unitPrice: 1000,
  baseAmount: 2000,
  gstRate: 18,
  gstAmount: 360,
  totalPrice: 2360,
  currency: 'INR',
  status: 'confirmed',
  checkInStatus: 'not_checked_in',
  bookedAt: '2026-12-11T09:00:00.000Z',
  updatedAt: '2026-12-11T09:00:00.000Z',
  ownedTicketsCount: 2,
  sharedTicketsCount: 0,
  isSplit: false,
  ownedTickets: [
    {
      id: 'tkt-1',
      bookingId: 'bkg-1',
      eventId: 'evt-1',
      originalOwnerId: 'user-1',
      currentOwnerId: 'user-1',
      seatNumber: 1,
      qrVersion: 1,
      status: 'confirmed',
      checkInStatus: 'not_checked_in',
      checkedInAt: null,
      checkedInBy: null,
      ticketClassId: 'tc-1',
      ticketClassName: 'VIP',
      qrPayload: {
        v: 2,
        type: 'billet_individual_ticket',
        ticketId: 'tkt-1',
        bookingId: 'bkg-1',
        eventId: 'evt-1',
        eventCode: 'EVT-101',
        ticketClassId: 'tc-1',
        ticketClassName: 'VIP',
        seatNumber: 1,
        qrVersion: 1,
        sig: 'a'.repeat(64),
      },
      qrCodeDataUrl: 'data:image/png;base64,iVBORw0KGgoTicket1==',
    },
    {
      id: 'tkt-2',
      bookingId: 'bkg-1',
      eventId: 'evt-1',
      originalOwnerId: 'user-1',
      currentOwnerId: 'user-1',
      seatNumber: 2,
      qrVersion: 1,
      status: 'confirmed',
      checkInStatus: 'not_checked_in',
      checkedInAt: null,
      checkedInBy: null,
      ticketClassId: 'tc-1',
      ticketClassName: 'VIP',
      qrPayload: {
        v: 2,
        type: 'billet_individual_ticket',
        ticketId: 'tkt-2',
        bookingId: 'bkg-1',
        eventId: 'evt-1',
        eventCode: 'EVT-101',
        ticketClassId: 'tc-1',
        ticketClassName: 'VIP',
        seatNumber: 2,
        qrVersion: 1,
        sig: 'b'.repeat(64),
      },
      qrCodeDataUrl: 'data:image/png;base64,iVBORw0KGgoTicket2==',
    },
  ],
  sharedTransfers: [],
  qrPayload: {
    v: 1,
    type: 'billet_ticket',
    bookingId: 'bkg-1',
    eventId: 'evt-1',
    eventCode: 'EVT-101',
    ticketClassId: 'tc-1',
    ticketClassName: 'VIP',
    tickets: 2,
    bookedAt: '2026-12-11T09:00:00.000Z',
    sig: 'c'.repeat(64),
  },
  qrCodeDataUrl: 'data:image/png;base64,iVBORw0KGgoBooking==',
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
    ticketPrice: 1000,
    availableSeats: 20,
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

describe('BookingsPage Ticket Splitting and Sharing', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    seedSession();
  });

  afterEach(() => {
    clearAuthSession();
  });

  it('splits a ticket from My Bookings, updates sender ticket count & shared transfer badge, and populates Shared History', async () => {
    const user = userEvent.setup();
    const updatedBookingAfterSplit: Booking = {
      ...multiTicketBooking,
      ownedTicketsCount: 1,
      sharedTicketsCount: 1,
      isSplit: true,
      qrPayload: null,
      qrCodeDataUrl: null,
      ownedTickets: [multiTicketBooking.ownedTickets![0]],
      sharedTransfers: [
        {
          id: 'tr-1',
          recipient: { id: 'u-bob', name: 'Bob', email: 'bob@example.com' },
          ticketCount: 1,
          status: 'accepted',
          transferredAt: '2026-12-12T12:00:00.000Z',
          seatNumbers: [2],
        },
      ],
    };

    const transferRecord: TicketTransferRecord = {
      id: 'tr-1',
      bookingId: 'bkg-1',
      eventId: 'evt-1',
      event: multiTicketBooking.event!,
      ticketClassName: 'VIP',
      ticketCount: 1,
      status: 'accepted',
      transferredAt: '2026-12-12T12:00:00.000Z',
      sender: { id: 'user-1', name: 'Ada Lovelace', email: 'ada@example.com' },
      recipient: { id: 'u-bob', name: 'Bob', email: 'bob@example.com' },
      originalOwner: {
        id: 'user-1',
        name: 'Ada Lovelace',
        email: 'ada@example.com',
      },
      tickets: [{ ticketId: 'tkt-2', seatNumber: 2 }],
    };

    vi.spyOn(bookingsApi, 'getMyBookings')
      .mockResolvedValueOnce([multiTicketBooking])
      .mockResolvedValueOnce([updatedBookingAfterSplit]);
    vi.spyOn(ticketsApi, 'getReceivedTicketGroups').mockResolvedValue([]);
    vi.spyOn(ticketsApi, 'getSentTransfers')
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([transferRecord]);
    vi.spyOn(ticketsApi, 'getRecentRecipients').mockResolvedValue([]);
    vi.spyOn(ticketsApi, 'searchRecipients').mockResolvedValue([
      { id: 'u-bob', name: 'Bob', email: 'bob@example.com' },
    ]);
    vi.spyOn(ticketsApi, 'splitTickets').mockResolvedValue({
      transfer: transferRecord,
      remainingOwnedCount: 1,
    });

    renderBookingsPage();

    await screen.findByRole('heading', { name: /sonic architecture live/i });
    await user.click(screen.getByRole('button', { name: /split tickets/i }));

    await user.click(screen.getByLabelText(/seat #2/i));
    await user.type(
      screen.getByLabelText(/recipient email/i),
      'bob@example.com'
    );
    await user.click(
      screen.getByRole('button', { name: /review & continue/i })
    );
    await user.click(screen.getByRole('button', { name: /confirm transfer/i }));

    await waitFor(() => {
      expect(screen.getByText(/owned 1 of 2/i)).toBeInTheDocument();
    });
    expect(
      screen.getAllByText(/bob@example\.com/i).length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/₹2,360\.00/)).toBeInTheDocument();

    // Switch to Shared History tab
    await user.click(screen.getByRole('button', { name: /shared history/i }));
    expect(await screen.findByText(/seat #2/i)).toBeInTheDocument();
    expect(screen.getByText(/accepted/i)).toBeInTheDocument();
  });

  it('displays received tickets in My Bookings with sharedBy, originalOwner, and current owner QR even when user made zero purchases', async () => {
    const user = userEvent.setup();
    seedSession('bob@example.com', 'u-bob');

    const receivedGroup: ReceivedTicketGroup = {
      bookingId: 'bkg-1',
      eventId: 'evt-1',
      event: multiTicketBooking.event!,
      ticketClassId: 'tc-1',
      ticketClassName: 'VIP',
      bookedAt: '2026-12-11T09:00:00.000Z',
      status: 'confirmed',
      originalOwner: {
        id: 'user-1',
        name: 'Ada Lovelace',
        email: 'ada@example.com',
      },
      sharedBy: {
        id: 'user-1',
        name: 'Ada Lovelace',
        email: 'ada@example.com',
      },
      transferredAt: '2026-12-12T12:00:00.000Z',
      transferStatus: 'accepted',
      ownedTickets: [
        {
          ...multiTicketBooking.ownedTickets![1],
          currentOwnerId: 'u-bob',
          qrVersion: 2,
          qrCodeDataUrl: 'data:image/png;base64,iVBORw0KGgoBobQR==',
        },
      ],
    };

    vi.spyOn(bookingsApi, 'getMyBookings').mockResolvedValue([]);
    vi.spyOn(ticketsApi, 'getReceivedTicketGroups').mockResolvedValue([
      receivedGroup,
    ]);
    vi.spyOn(ticketsApi, 'getSentTransfers').mockResolvedValue([]);

    renderBookingsPage();

    expect(await screen.findByText(/received via share/i)).toBeInTheDocument();
    expect(
      screen.getAllByText(/ada@example\.com/i).length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByAltText(/seat #2 ticket qr code/i)).toHaveAttribute(
      'src',
      'data:image/png;base64,iVBORw0KGgoBobQR=='
    );

    // Also accessible from dedicated Received Tickets tab
    await user.click(screen.getByRole('button', { name: /received tickets/i }));
    expect(screen.getByText(/sonic architecture live/i)).toBeInTheDocument();
  });
});
