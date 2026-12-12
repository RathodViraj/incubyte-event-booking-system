import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../../api/client';
import { ticketsApi } from '../../../api/ticketsApi';
import type { OwnedTicketItem, TicketTransferRecord } from '../../../types/api';
import { SplitTicketsModal } from './SplitTicketsModal';

const ownedTickets: OwnedTicketItem[] = [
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
    qrPayload: null,
    qrCodeDataUrl: null,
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
    qrPayload: null,
    qrCodeDataUrl: null,
  },
];

describe('SplitTicketsModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('shows last 3 recent recipients, searches emails while typing, confirms selection, and splits selected tickets', async () => {
    const user = userEvent.setup();
    vi.spyOn(ticketsApi, 'getRecentRecipients').mockResolvedValue([
      {
        id: 'u-bob',
        name: 'Bob',
        email: 'bob@example.com',
        lastSharedAt: '2026-12-10T10:00:00.000Z',
      },
      {
        id: 'u-carol',
        name: 'Carol',
        email: 'carol@example.com',
        lastSharedAt: '2026-12-09T10:00:00.000Z',
      },
    ]);
    const searchSpy = vi
      .spyOn(ticketsApi, 'searchRecipients')
      .mockResolvedValue([
        { id: 'u-dave', name: 'Dave', email: 'dave@example.com' },
      ]);

    const transferRecord: TicketTransferRecord = {
      id: 'tr-1',
      bookingId: 'bkg-1',
      eventId: 'evt-1',
      event: {
        id: 'evt-1',
        eventCode: 'EVT-101',
        name: 'Sonic Live',
        venue: 'Arena',
        category: 'music',
        eventStart: '2027-08-01T19:00:00.000Z',
        ticketPrice: 1000,
        availableSeats: 50,
      },
      ticketClassName: 'VIP',
      ticketCount: 1,
      status: 'accepted',
      transferredAt: '2026-12-12T12:00:00.000Z',
      sender: { id: 'user-1', name: 'Ada', email: 'ada@example.com' },
      recipient: { id: 'u-dave', name: 'Dave', email: 'dave@example.com' },
      originalOwner: { id: 'user-1', name: 'Ada', email: 'ada@example.com' },
      tickets: [{ ticketId: 'tkt-2', seatNumber: 2 }],
    };

    const splitSpy = vi.spyOn(ticketsApi, 'splitTickets').mockResolvedValue({
      transfer: transferRecord,
      remainingOwnedCount: 1,
    });
    const onSplitSuccess = vi.fn();

    render(
      <SplitTicketsModal
        bookingId="bkg-1"
        eventName="Sonic Live"
        eventCode="EVT-101"
        currentUserEmail="ada@example.com"
        ownedTickets={ownedTickets}
        onClose={vi.fn()}
        onSplitSuccess={onSplitSuccess}
      />
    );

    expect(await screen.findByText('bob@example.com')).toBeInTheDocument();
    expect(screen.getByText('carol@example.com')).toBeInTheDocument();

    // Select Seat #2
    await user.click(screen.getByLabelText(/seat #2/i));
    expect(screen.getByText(/1 ticket selected/i)).toBeInTheDocument();

    // Type to search registered users
    const emailInput = screen.getByLabelText(/recipient email/i);
    await user.type(emailInput, 'dave');

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith(
        'dave',
        8,
        expect.any(AbortSignal)
      );
    });

    const suggestionBtn = await screen.findByRole('button', {
      name: /dave@example\.com/i,
    });
    await user.click(suggestionBtn);

    // Proceed to confirmation step
    await user.click(
      screen.getByRole('button', { name: /review & continue/i })
    );
    expect(screen.getByText(/confirm ticket transfer/i)).toBeInTheDocument();
    expect(screen.getByText(/dave@example\.com/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm transfer/i }));

    await waitFor(() => {
      expect(splitSpy).toHaveBeenCalledWith('bkg-1', {
        ticketIds: ['tkt-2'],
        recipientEmail: 'dave@example.com',
      });
    });
    expect(onSplitSuccess).toHaveBeenCalledWith({
      transfer: transferRecord,
      remainingOwnedCount: 1,
    });
  });

  it('prevents self-sharing and displays server rejection errors on failure', async () => {
    const user = userEvent.setup();
    vi.spyOn(ticketsApi, 'getRecentRecipients').mockResolvedValue([]);
    vi.spyOn(ticketsApi, 'searchRecipients').mockResolvedValue([]);
    vi.spyOn(ticketsApi, 'splitTickets').mockRejectedValue(
      new ApiClientError('Recipient account not found', 404, 30007)
    );

    render(
      <SplitTicketsModal
        bookingId="bkg-1"
        eventName="Sonic Live"
        eventCode="EVT-101"
        currentUserEmail="ada@example.com"
        ownedTickets={ownedTickets}
        onClose={vi.fn()}
        onSplitSuccess={vi.fn()}
      />
    );

    await user.click(screen.getByLabelText(/seat #1/i));
    const emailInput = screen.getByLabelText(/recipient email/i);
    await user.type(emailInput, 'ada@example.com');
    await user.click(
      screen.getByRole('button', { name: /review & continue/i })
    );

    expect(
      await screen.findByText(/cannot share tickets with your own email/i)
    ).toBeInTheDocument();

    await user.clear(emailInput);
    await user.type(emailInput, 'missing@example.com');
    await user.click(
      screen.getByRole('button', { name: /review & continue/i })
    );
    await user.click(screen.getByRole('button', { name: /confirm transfer/i }));

    expect(
      await screen.findByText(/recipient account not found/i)
    ).toBeInTheDocument();
  });

  it('debounces recipient email search by 500ms while typing', async () => {
    vi.useFakeTimers();
    vi.spyOn(ticketsApi, 'getRecentRecipients').mockResolvedValue([]);
    const searchSpy = vi
      .spyOn(ticketsApi, 'searchRecipients')
      .mockResolvedValue([
        { id: 'u-dave', name: 'Dave', email: 'dave@example.com' },
      ]);

    render(
      <SplitTicketsModal
        bookingId="bkg-1"
        eventName="Sonic Live"
        eventCode="EVT-101"
        currentUserEmail="ada@example.com"
        ownedTickets={ownedTickets}
        onClose={vi.fn()}
        onSplitSuccess={vi.fn()}
      />
    );

    const emailInput = screen.getByLabelText(/recipient email/i);

    fireEvent.change(emailInput, { target: { value: 'd' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    expect(searchSpy).not.toHaveBeenCalled();

    fireEvent.change(emailInput, { target: { value: 'dave' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(499);
    });
    expect(searchSpy).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(searchSpy).toHaveBeenCalledTimes(1);
    expect(searchSpy).toHaveBeenCalledWith('dave', 8, expect.any(AbortSignal));
  });
});
