import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { eventsApi } from '../../../api/eventsApi';
import type { EventItem } from '../../../types/api';
import { EventDetailsModal } from './EventDetailsModal';

const sampleEvent: EventItem = {
  id: 'uuid-hidden-event-id-999',
  eventCode: 'SONIC-2027',
  name: 'Midnight Modular Concert',
  venue: 'Brutalist Turbine Hall',
  category: 'music',
  description: 'Spatial audio hardware live set across 8 discrete channels.',
  eventStart: '2027-07-22T20:30:00.000Z',
  googleMapsUrl: 'https://maps.google.com/?q=Brutalist+Turbine+Hall',
  gstRate: 18,
  currency: 'INR',
  ticketPrice: 450,
  availableSeats: 28,
  hypeCount: 19,
  hasHyped: false,
  bookedTickets: 72,
  totalCapacity: 100,
  bookingPercentage: 72,
  ticketClasses: [
    {
      id: 'tc-hidden-std',
      eventId: 'uuid-hidden-event-id-999',
      name: 'Standard Standing',
      price: 450,
      availableSeats: 20,
      currency: 'INR',
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'tc-hidden-balcony',
      eventId: 'uuid-hidden-event-id-999',
      name: 'Acoustic Balcony',
      price: 950,
      availableSeats: 8,
      currency: 'INR',
      createdAt: '',
      updatedAt: '',
    },
  ],
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
};

describe('EventDetailsModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(eventsApi, 'getEventImages').mockResolvedValue({
      eventId: 'uuid-hidden-event-id-999',
      images: [],
      primaryImage: null,
    });
  });

  it('displays full event metadata except event ID and percentage filled, and applies fill color to Reserve Pass', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSelectBook = vi.fn();

    render(
      <EventDetailsModal
        event={sampleEvent}
        nowMs={Date.parse('2026-12-12T12:00:00.000Z')}
        onClose={onClose}
        onSelectBook={onSelectBook}
      />
    );

    expect(
      screen.getByRole('dialog', { name: /midnight modular concert/i })
    ).toBeInTheDocument();
    expect(screen.getByText('SONIC-2027')).toBeInTheDocument();
    expect(screen.getByText('music')).toBeInTheDocument();
    expect(
      screen.getByText(/spatial audio hardware live set/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /brutalist turbine hall/i })
    ).toHaveAttribute(
      'href',
      'https://maps.google.com/?q=Brutalist+Turbine+Hall'
    );
    expect(screen.getByText(/standard standing/i)).toBeInTheDocument();
    expect(screen.getByText(/acoustic balcony/i)).toBeInTheDocument();
    expect(screen.getByText(/28 seats left/i)).toBeInTheDocument();
    expect(screen.getByText(/18% gst/i)).toBeInTheDocument();

    // Must NOT expose internal event ID or percentage filled
    expect(
      screen.queryByText(/uuid-hidden-event-id-999/i)
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/tc-hidden-/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/72%/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/capacity filled/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/booked/i)).not.toBeInTheDocument();

    // Urgency color applied to Reserve Pass button (72% -> amber-500)
    const reserveBtn = screen.getByRole('button', { name: /reserve pass/i });
    expect(reserveBtn).toHaveClass('bg-amber-500');

    await user.click(reserveBtn);
    expect(onSelectBook).toHaveBeenCalledWith(sampleEvent);

    await user.click(
      screen.getByRole('button', { name: /close event details/i })
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
