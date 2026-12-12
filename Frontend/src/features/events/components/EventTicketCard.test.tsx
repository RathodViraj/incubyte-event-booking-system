import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { eventsApi } from '../../../api/eventsApi';
import type { EventItem } from '../../../types/api';
import { EventTicketCard } from './EventTicketCard';

const baseUpcomingEvent: EventItem = {
  id: 'evt-1',
  eventCode: 'CONF-2027',
  name: 'TypeScript Architecture Summit',
  venue: 'Grand Convention Hall',
  category: 'conference',
  description: 'Deep dive into typed distributed systems.',
  eventStart: '2027-06-15T18:00:00.000Z',
  googleMapsUrl: null,
  gstRate: 18,
  currency: 'INR',
  ticketPrice: 99.5,
  availableSeats: 45,
  ticketClasses: [
    {
      id: 'tc-1',
      eventId: 'evt-1',
      name: 'Standard',
      price: 99.5,
      availableSeats: 35,
      currency: 'INR',
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'tc-2',
      eventId: 'evt-1',
      name: 'VIP',
      price: 499,
      availableSeats: 10,
      currency: 'INR',
      createdAt: '',
      updatedAt: '',
    },
  ],
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
};

describe('EventTicketCard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(eventsApi, 'getEventImages').mockResolvedValue({
      eventId: 'evt-1',
      images: [
        {
          id: 'img-1',
          eventId: 'evt-1',
          url: '/uploads/primary.jpg',
          originalFilename: 'primary.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 1200,
          isPrimary: true,
          sortOrder: 0,
          createdAt: '',
          updatedAt: '',
        },
        {
          id: 'img-2',
          eventId: 'evt-1',
          url: '/uploads/secondary.jpg',
          originalFilename: 'secondary.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 1400,
          isPrimary: false,
          sortOrder: 1,
          createdAt: '',
          updatedAt: '',
        },
      ],
      primaryImage: {
        id: 'img-1',
        eventId: 'evt-1',
        url: '/uploads/primary.jpg',
        originalFilename: 'primary.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 1200,
        isPrimary: true,
        sortOrder: 0,
        createdAt: '',
        updatedAt: '',
      },
    });
  });

  it('shows primary image on the left and event name, venue, date, hype, Book @ lowest INR price, Event Details, and Reserve Pass on the right', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onViewDetails = vi.fn();

    render(
      <EventTicketCard
        event={{ ...baseUpcomingEvent, hypeCount: 7 }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
        onSelectBook={onSelect}
        onViewDetails={onViewDetails}
      />
    );

    expect(
      screen.getByRole('heading', { name: /typescript architecture summit/i })
    ).toBeInTheDocument();
    expect(screen.getByText('Grand Convention Hall')).toBeInTheDocument();
    expect(screen.getByText(/book @ ₹99\.50 inr/i)).toBeInTheDocument();

    // Primary image renders without multi-image carousel controls on the card
    const img = await screen.findByRole('img', {
      name: /typescript architecture summit primary image/i,
    });
    expect(img).toHaveAttribute(
      'src',
      expect.stringContaining('/uploads/primary.jpg')
    );
    expect(
      screen.queryByRole('button', { name: /next image/i })
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/1 \/ 2/)).not.toBeInTheDocument();

    // Event id and capacity percentage must never render on card
    expect(screen.queryByText('evt-1')).not.toBeInTheDocument();
    expect(screen.queryByText(/booked/i)).not.toBeInTheDocument();

    // Opens Event Details callback
    await user.click(screen.getByRole('button', { name: /event details/i }));
    expect(onViewDetails).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'evt-1' })
    );

    // Reserve Pass callback
    const button = screen.getByRole('button', { name: /reserve pass/i });
    expect(button).toBeEnabled();
    await user.click(button);
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'evt-1' })
    );
  });

  it('shows the lowest price among still-available ticket classes', () => {
    render(
      <EventTicketCard
        event={{
          ...baseUpcomingEvent,
          ticketClasses: [
            {
              ...baseUpcomingEvent.ticketClasses![0],
              availableSeats: 0,
            },
            {
              ...baseUpcomingEvent.ticketClasses![1],
              price: 499,
              availableSeats: 5,
            },
          ],
        }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
      />
    );

    expect(screen.getByText(/book @ ₹499\.00 inr/i)).toBeInTheDocument();
  });

  it('renders venue as an external Google Maps link when googleMapsUrl is configured', () => {
    render(
      <EventTicketCard
        event={{
          ...baseUpcomingEvent,
          googleMapsUrl: 'https://maps.google.com/?q=Grand+Convention+Hall',
        }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
      />
    );

    const mapLink = screen.getByRole('link', {
      name: /grand convention hall/i,
    });
    expect(mapLink).toHaveAttribute(
      'href',
      'https://maps.google.com/?q=Grand+Convention+Hall'
    );
    expect(mapLink).toHaveAttribute('target', '_blank');
    expect(mapLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('hides booking button for admin users while keeping Event Details', async () => {
    const user = userEvent.setup();
    const onViewDetails = vi.fn();

    render(
      <EventTicketCard
        event={baseUpcomingEvent}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
        isAdmin
        onViewDetails={onViewDetails}
      />
    );

    expect(
      screen.queryByRole('button', { name: /reserve pass/i })
    ).not.toBeInTheDocument();
    expect(screen.getByText(/admin view only/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /event details/i }));
    expect(onViewDetails).toHaveBeenCalledTimes(1);
  });

  it('disables Reserve Pass when sold out or already started', () => {
    const { rerender } = render(
      <EventTicketCard
        event={{ ...baseUpcomingEvent, availableSeats: 0 }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
      />
    );

    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();

    rerender(
      <EventTicketCard
        event={{
          ...baseUpcomingEvent,
          eventStart: '2026-12-10T10:00:00.000Z',
        }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
      />
    );

    expect(
      screen.getByRole('button', { name: /event started/i })
    ).toBeDisabled();
  });

  it('handles Hype button transitions cleanly for members and read-only badge for admins', async () => {
    const user = userEvent.setup();
    const onHype = vi.fn().mockResolvedValue(undefined);

    const { rerender } = render(
      <EventTicketCard
        event={{
          ...baseUpcomingEvent,
          hypeCount: 12,
          hasHyped: false,
        }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
        onHype={onHype}
      />
    );

    const hypeButton = screen.getByRole('button', { name: /hype/i });
    expect(hypeButton).toBeEnabled();
    expect(screen.getByText('12')).toBeInTheDocument();

    await user.click(hypeButton);
    await waitFor(() => {
      expect(onHype).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'evt-1' })
      );
    });

    rerender(
      <EventTicketCard
        event={{
          ...baseUpcomingEvent,
          hypeCount: 13,
          hasHyped: true,
        }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
        onHype={onHype}
      />
    );

    expect(screen.getByRole('button', { name: /hyped/i })).toBeDisabled();
    expect(screen.getByText('13')).toBeInTheDocument();

    rerender(
      <EventTicketCard
        event={{
          ...baseUpcomingEvent,
          hypeCount: 13,
          hasHyped: false,
        }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
        isAdmin
        onHype={onHype}
      />
    );
    expect(
      screen.queryByRole('button', { name: /hype/i })
    ).not.toBeInTheDocument();
  });

  it('applies fill-percentage colors (normal <50%, Amber >=50%, Red >=90%) on Reserve Pass without displaying fill percentage text', () => {
    const { rerender } = render(
      <EventTicketCard
        event={{ ...baseUpcomingEvent, bookingPercentage: 25 }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
      />
    );

    expect(screen.queryByText(/25%/)).not.toBeInTheDocument();
    expect(screen.queryByText(/capacity filled/i)).not.toBeInTheDocument();

    rerender(
      <EventTicketCard
        event={{ ...baseUpcomingEvent, bookingPercentage: 50 }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
      />
    );

    expect(screen.queryByText(/50%/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reserve pass/i })).toHaveClass(
      'bg-amber-500'
    );

    rerender(
      <EventTicketCard
        event={{ ...baseUpcomingEvent, bookingPercentage: 92 }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
      />
    );

    expect(screen.queryByText(/92%/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reserve pass/i })).toHaveClass(
      'bg-rose-600'
    );
  });
});
