import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { EventItem } from '../../../types/api';
import { EventTicketCard } from './EventTicketCard';

const baseUpcomingEvent: EventItem = {
  id: 'evt-1',
  eventCode: 'CONF-2027',
  name: 'TypeScript Architecture Summit',
  venue: 'Grand Convention Hall',
  category: 'conference',
  eventStart: '2027-06-15T18:00:00.000Z',
  ticketPrice: 99.5,
  availableSeats: 45,
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
};

describe('EventTicketCard', () => {
  it('renders event metadata, price, and enabled Reserve Pass button for upcoming available events', async () => {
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
    expect(screen.getByText('conference')).toBeInTheDocument();
    expect(screen.getByText('$99.50')).toBeInTheDocument();
    expect(screen.getByText(/45 seats left/i)).toBeInTheDocument();

    const button = screen.getByRole('button', { name: /reserve pass/i });
    expect(button).toBeEnabled();
    await user.click(button);
    expect(onSelect).toHaveBeenCalledWith(baseUpcomingEvent);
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
});
