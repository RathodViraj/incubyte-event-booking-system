import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bookingsApi } from '../../../api/bookingsApi';
import { ApiClientError } from '../../../api/client';
import type { Booking, EventItem } from '../../../types/api';
import { BookingCheckoutModal } from './BookingCheckoutModal';

const sampleEvent: EventItem = {
  id: 'evt-1',
  eventCode: 'CONF-2027',
  name: 'TypeScript Summit',
  venue: 'Grand Hall',
  category: 'conference',
  eventStart: '2027-06-20T18:00:00.000Z',
  ticketPrice: 50,
  availableSeats: 6,
  createdAt: '',
  updatedAt: '',
};

const sampleBooking: Booking = {
  id: 'bkg-101',
  userId: 'user-1',
  eventId: 'evt-1',
  tickets: 3,
  totalPrice: 150,
  status: 'confirmed',
  bookedAt: '2026-12-11T15:00:00.000Z',
  updatedAt: '2026-12-11T15:00:00.000Z',
  event: {
    id: 'evt-1',
    eventCode: 'CONF-2027',
    name: 'TypeScript Summit',
    venue: 'Grand Hall',
    category: 'conference',
    eventStart: '2027-06-20T18:00:00.000Z',
    ticketPrice: 50,
    availableSeats: 3,
  },
};

function renderModal(onBooked = vi.fn(), onClose = vi.fn()) {
  return render(
    <MemoryRouter>
      <BookingCheckoutModal
        event={sampleEvent}
        onBooked={onBooked}
        onClose={onClose}
      />
    </MemoryRouter>
  );
}

describe('BookingCheckoutModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('updates live total price and confirms booking using server response', async () => {
    const user = userEvent.setup();
    const onBooked = vi.fn();
    const bookSpy = vi
      .spyOn(bookingsApi, 'bookTickets')
      .mockResolvedValue(sampleBooking);

    renderModal(onBooked);

    expect(screen.getByText('$50.00')).toBeInTheDocument();

    const plusBtn = screen.getByRole('button', { name: /increase tickets/i });
    await user.click(plusBtn);
    await user.click(plusBtn);

    expect(screen.getByLabelText(/ticket quantity/i)).toHaveValue(3);
    expect(screen.getByText('$150.00')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /confirm 3 tickets/i })
    );

    await waitFor(() => {
      expect(bookSpy).toHaveBeenCalledWith('evt-1', 3);
      expect(onBooked).toHaveBeenCalledWith(sampleBooking);
    });

    expect(screen.getByText(/booking confirmed/i)).toBeInTheDocument();
    expect(screen.getByText(/bkg-101/i)).toBeInTheDocument();
  });

  it('validates invalid ticket counts before calling API', async () => {
    const user = userEvent.setup();
    const bookSpy = vi.spyOn(bookingsApi, 'bookTickets');
    renderModal();

    const qtyInput = screen.getByLabelText(/ticket quantity/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '9');
    await user.click(
      screen.getByRole('button', { name: /confirm 9 tickets/i })
    );

    expect(
      await screen.findByText(/only 6 seats remaining/i)
    ).toBeInTheDocument();
    expect(bookSpy).not.toHaveBeenCalled();
  });

  it('displays server error and prevents duplicate submission while in progress', async () => {
    const user = userEvent.setup();
    let rejectPromise!: (err: unknown) => void;
    const pending = new Promise<Booking>((_resolve, reject) => {
      rejectPromise = reject;
    });
    const bookSpy = vi
      .spyOn(bookingsApi, 'bookTickets')
      .mockReturnValue(pending);

    renderModal();

    const submitBtn = screen.getByRole('button', { name: /confirm 1 ticket/i });
    await user.click(submitBtn);
    await user.click(submitBtn);

    expect(bookSpy).toHaveBeenCalledTimes(1);
    expect(submitBtn).toBeDisabled();

    rejectPromise(
      new ApiClientError('Requested tickets exceed available seats', 409, 50002)
    );

    expect(
      await screen.findByText(/requested tickets exceed available seats/i)
    ).toBeInTheDocument();
  });
});
