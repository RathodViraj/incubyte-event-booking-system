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
      images: [],
      primaryImage: null,
    });
  });

  it('renders event metadata, INR price, ticket classes, GST note, and enabled Reserve Pass button', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <EventTicketCard
        event={baseUpcomingEvent}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
        onSelectBook={onSelect}
      />
    );

    expect(screen.getByText('CONF-2027')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /typescript architecture summit/i })
    ).toBeInTheDocument();
    expect(screen.getByText('Grand Convention Hall')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /grand convention hall/i })
    ).not.toBeInTheDocument();
    expect(screen.getByText('conference')).toBeInTheDocument();
    expect(screen.getByText('₹99.50')).toBeInTheDocument();
    expect(screen.getByText(/\+ 18% GST/i)).toBeInTheDocument();
    expect(screen.getByText(/standard · ₹99\.50 \(35\)/i)).toBeInTheDocument();
    expect(screen.getByText(/vip · ₹499\.00 \(10\)/i)).toBeInTheDocument();
    expect(screen.getByText(/45 seats left/i)).toBeInTheDocument();

    const button = screen.getByRole('button', { name: /reserve pass/i });
    expect(button).toBeEnabled();
    await user.click(button);
    expect(onSelect).toHaveBeenCalledWith(baseUpcomingEvent);
    await waitFor(() => {
      expect(eventsApi.getEventImages).toHaveBeenCalled();
    });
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

  it('hides booking button for admin users', () => {
    render(
      <EventTicketCard
        event={baseUpcomingEvent}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
        isAdmin
      />
    );

    expect(
      screen.queryByRole('button', { name: /reserve pass/i })
    ).not.toBeInTheDocument();
    expect(screen.getByText(/admin view only/i)).toBeInTheDocument();
  });

  it('disables booking when upcoming event is sold out', () => {
    render(
      <EventTicketCard
        event={{ ...baseUpcomingEvent, availableSeats: 0 }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
      />
    );

    expect(screen.getAllByText(/sold out/i).length).toBeGreaterThan(0);
    const button = screen.getByRole('button', { name: /sold out/i });
    expect(button).toBeDisabled();
  });

  it('disables booking when event has already started', () => {
    render(
      <EventTicketCard
        event={{
          ...baseUpcomingEvent,
          eventStart: '2026-12-10T10:00:00.000Z',
        }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
      />
    );

    expect(screen.getAllByText(/event started/i).length).toBeGreaterThan(0);
    const button = screen.getByRole('button', { name: /event started/i });
    expect(button).toBeDisabled();
  });

  it('highlights low seat availability when 1 to 10 seats remain', () => {
    render(
      <EventTicketCard
        event={{ ...baseUpcomingEvent, availableSeats: 6 }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
      />
    );

    expect(screen.getByText(/low seats/i)).toBeInTheDocument();
    expect(screen.getByText(/6 seats left/i)).toBeInTheDocument();
  });

  it('displays event description and Hype button state transitions cleanly', async () => {
    const user = userEvent.setup();
    const onHype = vi.fn().mockResolvedValue(undefined);

    const { rerender } = render(
      <EventTicketCard
        event={{
          ...baseUpcomingEvent,
          description: 'Acoustic ensemble in a brutalist hall.',
          hypeCount: 12,
          hasHyped: false,
        }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
        onHype={onHype}
      />
    );

    expect(
      screen.getByText(/acoustic ensemble in a brutalist hall\./i)
    ).toBeInTheDocument();
    const hypeButton = screen.getByRole('button', { name: /hype/i });
    expect(hypeButton).toBeEnabled();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByTestId('hype-flame-icon')).toHaveAttribute(
      'data-filled',
      'false'
    );

    await user.click(hypeButton);
    expect(onHype).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'evt-1' })
    );

    rerender(
      <EventTicketCard
        event={{
          ...baseUpcomingEvent,
          description: 'Acoustic ensemble in a brutalist hall.',
          hypeCount: 13,
          hasHyped: true,
        }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
        onHype={onHype}
      />
    );

    const hypedButton = screen.getByRole('button', { name: /hyped/i });
    expect(hypedButton).toBeDisabled();
    expect(screen.getByText('13')).toBeInTheDocument();
    expect(screen.getByTestId('hype-flame-icon')).toHaveAttribute(
      'data-filled',
      'true'
    );

    // Admin users must not see an interactive Hype button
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
    expect(screen.getByText('13')).toBeInTheDocument();
  });

  it('shows normal (<50%), Amber 50% indicator, and Red 90% indicator priority on booking button', () => {
    const { rerender } = render(
      <EventTicketCard
        event={{ ...baseUpcomingEvent, bookingPercentage: 25 }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
      />
    );

    expect(screen.getByText(/25% booked/i)).toBeInTheDocument();
    expect(
      screen.queryByText(/half the tickets are already booked!/i)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/almost sold out! book now\./i)
    ).not.toBeInTheDocument();

    rerender(
      <EventTicketCard
        event={{ ...baseUpcomingEvent, bookingPercentage: 50 }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
      />
    );

    expect(screen.getByText(/50% booked/i)).toBeInTheDocument();
    expect(
      screen.getByText(/half the tickets are already booked!/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reserve pass/i })).toHaveClass(
      'bg-amber-500'
    );

    rerender(
      <EventTicketCard
        event={{ ...baseUpcomingEvent, bookingPercentage: 92 }}
        nowMs={Date.parse('2026-12-11T12:00:00.000Z')}
      />
    );

    expect(screen.getByText(/92% booked/i)).toBeInTheDocument();
    expect(
      screen.getByText(/almost sold out! book now\./i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/half the tickets are already booked!/i)
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reserve pass/i })).toHaveClass(
      'bg-rose-600'
    );
  });
});
