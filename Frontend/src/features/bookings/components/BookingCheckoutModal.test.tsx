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
  gstRate: 18,
  currency: 'INR',
  ticketPrice: 500,
  availableSeats: 8,
  ticketClasses: [
    {
      id: 'tc-std',
      eventId: 'evt-1',
      name: 'Standard',
      price: 500,
      availableSeats: 6,
      currency: 'INR',
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'tc-vip',
      eventId: 'evt-1',
      name: 'VIP',
      price: 1000,
      availableSeats: 2,
      currency: 'INR',
      createdAt: '',
      updatedAt: '',
    },
  ],
  createdAt: '',
  updatedAt: '',
};

const sampleBooking: Booking = {
  id: 'bkg-101',
  userId: 'user-1',
  eventId: 'evt-1',
  ticketClassId: 'tc-vip',
  ticketClassName: 'VIP',
  tickets: 2,
  unitPrice: 1000,
  baseAmount: 2000,
  gstRate: 18,
  gstAmount: 360,
  totalPrice: 2360,
  currency: 'INR',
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
    gstRate: 18,
    currency: 'INR',
    ticketPrice: 500,
    availableSeats: 6,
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

  it('allows selecting a ticket class, calculates INR + GST breakdown live, and confirms booking', async () => {
    const user = userEvent.setup();
    const onBooked = vi.fn();
    const bookSpy = vi
      .spyOn(bookingsApi, 'bookTickets')
      .mockResolvedValue(sampleBooking);

    renderModal(onBooked);

    // Defaults to Standard (500 + 18% GST = 590)
    expect(screen.getByText('₹590.00')).toBeInTheDocument();

    // Switch to VIP (1000)
    await user.click(screen.getByRole('radio', { name: /vip/i }));
    expect(screen.getByText('₹1,180.00')).toBeInTheDocument();

    // Increase to 2 tickets -> Base ₹2,000.00, GST ₹360.00, Total ₹2,360.00
    await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    expect(screen.getByLabelText(/ticket quantity/i)).toHaveValue(2);
    expect(screen.getByText('₹2,000.00')).toBeInTheDocument();
    expect(screen.getByText('₹360.00')).toBeInTheDocument();
    expect(screen.getByText('₹2,360.00')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /confirm 2 tickets/i })
    );

    await waitFor(() => {
      expect(bookSpy).toHaveBeenCalledWith('evt-1', 2, 'tc-vip');
      expect(onBooked).toHaveBeenCalledWith(sampleBooking);
    });

    expect(screen.getByText(/booking confirmed/i)).toBeInTheDocument();
    expect(screen.getByText(/bkg-101/i)).toBeInTheDocument();
    expect(screen.getByText('VIP')).toBeInTheDocument();
    expect(screen.getByText('₹2,360.00')).toBeInTheDocument();
  });

  it('validates invalid ticket counts against the selected ticket class seats before calling API', async () => {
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

  it('displays overall bookingPercentage and 50%/90% indicator consistently regardless of ticket class', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <BookingCheckoutModal
          event={{
            ...sampleEvent,
            bookingPercentage: 55,
            bookedTickets: 55,
            totalCapacity: 100,
          }}
          onBooked={vi.fn()}
          onClose={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/55% booked/i)).toBeInTheDocument();
    expect(
      screen.getByText(/half the tickets are already booked!/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /confirm 1 ticket/i })
    ).toHaveClass('bg-amber-500');

    // Switching selected ticket class must keep the same overall percentage indicator
    await user.click(screen.getByRole('radio', { name: /vip/i }));
    expect(screen.getByText(/55% booked/i)).toBeInTheDocument();
    expect(
      screen.getByText(/half the tickets are already booked!/i)
    ).toBeInTheDocument();
  });
});
