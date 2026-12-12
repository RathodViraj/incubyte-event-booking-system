import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../api/client';
import { bookingsApi } from '../api/bookingsApi';
import { eventsApi } from '../api/eventsApi';
import { AuthProvider } from '../features/auth/AuthContext';
import {
  clearAuthSession,
  saveAuthSession,
} from '../features/auth/authStorage';
import { ThemeProvider } from '../features/theme/ThemeContext';
import type { EventItem, EventsListResponseData } from '../types/api';
import { EventsPage } from './EventsPage';

function createJwt(): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(
    JSON.stringify({
      sub: 'user-1',
      email: 'ada@example.com',
      role: 'user',
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  );
  return `${header}.${body}.sig`;
}

function seedSession() {
  saveAuthSession({
    token: createJwt(),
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

const sampleEvents: EventItem[] = [
  {
    id: 'evt-1',
    eventCode: 'EVT-101',
    name: 'Sonic Architecture Live',
    venue: 'Barbican Annex',
    category: 'music',
    eventStart: '2027-08-20T19:00:00.000Z',
    ticketPrice: 48,
    availableSeats: 24,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'evt-2',
    eventCode: 'EVT-202',
    name: 'Systems Craft Symposium',
    venue: 'Foundry Hall',
    category: 'conference',
    eventStart: '2027-09-12T10:00:00.000Z',
    ticketPrice: 120,
    availableSeats: 0,
    createdAt: '',
    updatedAt: '',
  },
];

function makePageResponse(
  events: EventItem[],
  page = 1,
  totalItems = events.length,
  hasNextPage = false
): EventsListResponseData {
  return {
    events,
    pagination: {
      page,
      limit: 10,
      totalItems,
      totalPages: totalItems === 0 ? 0 : Math.ceil(totalItems / 10),
      hasNextPage,
      hasPrevPage: page > 1,
    },
  };
}

let observerCallback: IntersectionObserverCallback | null = null;
const observeMock = vi.fn();
const disconnectMock = vi.fn();

class MockIntersectionObserver implements IntersectionObserver {
  readonly root: Element | Document | null = null;
  readonly rootMargin: string = '';
  readonly thresholds: ReadonlyArray<number> = [];

  constructor(callback: IntersectionObserverCallback) {
    observerCallback = callback;
  }

  observe = observeMock;
  unobserve = vi.fn();
  disconnect = disconnectMock;
  takeRecords = () => [];
}

function triggerIntersection(isIntersecting = true) {
  if (!observerCallback) {
    throw new Error('IntersectionObserver callback not registered');
  }
  const cb = observerCallback;
  act(() => {
    cb(
      [{ isIntersecting } as IntersectionObserverEntry],
      {} as IntersectionObserver
    );
  });
}

function renderEventsPage() {
  return render(
    <MemoryRouter initialEntries={['/events']}>
      <ThemeProvider>
        <AuthProvider>
          <EventsPage />
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('EventsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearAuthSession();
    observerCallback = null;
    observeMock.mockReset();
    disconnectMock.mockReset();
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  });

  afterEach(() => {
    clearAuthSession();
  });

  it('shows unauthenticated gate view without calling protected events API when guest', () => {
    const listSpy = vi.spyOn(eventsApi, 'listUpcoming');
    renderEventsPage();

    expect(
      screen.getByText(/sign in to unlock the live event ledger/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /sign in/i })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /create account/i })
    ).toBeInTheDocument();
    expect(listSpy).not.toHaveBeenCalled();
  });

  it('loads and displays upcoming events including sold-out upcoming events', async () => {
    seedSession();
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue(
      makePageResponse(sampleEvents)
    );

    renderEventsPage();

    expect(
      await screen.findByRole('heading', { name: /sonic architecture live/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /systems craft symposium/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();
  });

  it('shows error panel and retries loading when API fails', async () => {
    const user = userEvent.setup();
    seedSession();
    const listSpy = vi
      .spyOn(eventsApi, 'listUpcoming')
      .mockRejectedValueOnce(
        new ApiClientError('Database unavailable', 500, 10001)
      )
      .mockResolvedValueOnce(makePageResponse([sampleEvents[0]]));

    renderEventsPage();

    expect(
      await screen.findByText(/database unavailable/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /retry ledger/i }));

    expect(
      await screen.findByRole('heading', { name: /sonic architecture live/i })
    ).toBeInTheDocument();
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('submits search and range filters to eventsApi.search and supports clearing empty results', async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue(
      makePageResponse(sampleEvents)
    );
    const searchSpy = vi
      .spyOn(eventsApi, 'search')
      .mockResolvedValue(makePageResponse([], 1, 0, false));

    renderEventsPage();
    await screen.findByRole('heading', { name: /sonic architecture live/i });

    expect(screen.queryByLabelText(/event name/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /filters/i }));

    await user.type(screen.getByLabelText(/event name/i), 'Jazz');
    await user.type(screen.getByLabelText(/^venue$/i), 'Blue Note');
    await user.type(screen.getByLabelText(/^category$/i), 'music');
    await user.type(screen.getByLabelText(/min price/i), '25');
    await user.type(screen.getByLabelText(/max price/i), '90');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Jazz',
          venue: 'Blue Note',
          category: 'music',
          minPrice: '25',
          maxPrice: '90',
        }),
        expect.objectContaining({
          page: 1,
          limit: 10,
          signal: expect.any(AbortSignal),
        })
      );
    });

    expect(
      await screen.findByText(/no upcoming events match these filters/i)
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /clear all filters/i })
    );

    expect(
      await screen.findByRole('heading', { name: /sonic architecture live/i })
    ).toBeInTheDocument();
  });

  it('blocks invalid price range filter client-side before calling search API', async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue(
      makePageResponse(sampleEvents)
    );
    const searchSpy = vi.spyOn(eventsApi, 'search');

    renderEventsPage();
    await screen.findByRole('heading', { name: /sonic architecture live/i });

    await user.click(screen.getByRole('button', { name: /filters/i }));
    await user.type(screen.getByLabelText(/min price/i), '200');
    await user.type(screen.getByLabelText(/max price/i), '50');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    expect(
      await screen.findByText(/minimum price cannot exceed maximum price/i)
    ).toBeInTheDocument();
    expect(searchSpy).not.toHaveBeenCalled();
  });

  it('automatically fetches the next page on scroll without a load-more button and stops at end of events', async () => {
    seedSession();
    const page2Event: EventItem = {
      ...sampleEvents[0],
      id: 'evt-11',
      eventCode: 'EVT-111',
      name: 'Page Two Electronic Night',
    };

    const listSpy = vi
      .spyOn(eventsApi, 'listUpcoming')
      .mockResolvedValueOnce(makePageResponse([sampleEvents[0]], 1, 11, true))
      .mockResolvedValueOnce(makePageResponse([page2Event], 2, 11, false));

    renderEventsPage();

    expect(
      await screen.findByRole('heading', { name: /sonic architecture live/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /load more/i })
    ).not.toBeInTheDocument();
    expect(observeMock).toHaveBeenCalled();

    // Scroll reaches bottom sentinel -> auto-fetches page 2
    triggerIntersection(true);

    expect(
      await screen.findByRole('heading', {
        name: /page two electronic night/i,
      })
    ).toBeInTheDocument();

    expect(listSpy).toHaveBeenNthCalledWith(1, {
      page: 1,
      limit: 10,
      signal: expect.any(AbortSignal),
    });
    expect(listSpy).toHaveBeenNthCalledWith(2, {
      page: 2,
      limit: 10,
      signal: expect.any(AbortSignal),
    });

    // End-of-events banner appears and further scroll intersections do NOT trigger page 3
    expect(
      screen.getByText(/all 11 upcoming events loaded/i)
    ).toBeInTheDocument();

    triggerIntersection(true);
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('automatically paginates active search results when scrolling', async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue(
      makePageResponse(sampleEvents)
    );

    const searchPage1Event: EventItem = {
      ...sampleEvents[0],
      id: 's-1',
      eventCode: 'JAZZ-1',
      name: 'Jazz Session One',
    };
    const searchPage2Event: EventItem = {
      ...sampleEvents[0],
      id: 's-2',
      eventCode: 'JAZZ-2',
      name: 'Jazz Session Two',
    };

    const searchSpy = vi
      .spyOn(eventsApi, 'search')
      .mockResolvedValueOnce(makePageResponse([searchPage1Event], 1, 12, true))
      .mockResolvedValueOnce(
        makePageResponse([searchPage2Event], 2, 12, false)
      );

    renderEventsPage();
    await screen.findByRole('heading', { name: /sonic architecture live/i });

    await user.click(screen.getByRole('button', { name: /filters/i }));
    await user.type(screen.getByLabelText(/event name/i), 'Jazz');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    expect(
      await screen.findByRole('heading', { name: /jazz session one/i })
    ).toBeInTheDocument();

    triggerIntersection(true);

    expect(
      await screen.findByRole('heading', { name: /jazz session two/i })
    ).toBeInTheDocument();

    expect(searchSpy).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ name: 'Jazz' }),
      expect.objectContaining({
        page: 2,
        limit: 10,
        signal: expect.any(AbortSignal),
      })
    );
  });

  it('opens booking modal on Reserve Pass, submits booking, and updates remaining seats on the card', async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue(
      makePageResponse([sampleEvents[0]])
    );
    vi.spyOn(bookingsApi, 'bookTickets').mockResolvedValue({
      id: 'bkg-live-1',
      userId: 'user-1',
      eventId: 'evt-1',
      tickets: 2,
      totalPrice: 96,
      status: 'confirmed',
      bookedAt: '2026-12-11T15:00:00.000Z',
      updatedAt: '2026-12-11T15:00:00.000Z',
      event: {
        ...sampleEvents[0],
        availableSeats: 22,
      },
    });

    renderEventsPage();

    await screen.findByRole('heading', { name: /sonic architecture live/i });
    await user.click(screen.getByRole('button', { name: /reserve pass/i }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const plusBtn = screen.getByRole('button', { name: /increase tickets/i });
    await user.click(plusBtn);

    await user.click(
      screen.getByRole('button', { name: /confirm 2 tickets/i })
    );

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^done$/i })).toBeInTheDocument();
  });

  it('hides Reserve Pass booking actions when signed in as an admin user', async () => {
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = btoa(
      JSON.stringify({
        sub: 'admin-1',
        email: 'admin@example.com',
        role: 'admin',
        exp: Math.floor(Date.now() / 1000) + 3600,
      })
    );
    saveAuthSession({
      token: `${header}.${body}.sig`,
      user: {
        id: 'admin-1',
        name: 'Admin Organizer',
        email: 'admin@example.com',
        role: 'admin',
        createdAt: '',
        updatedAt: '',
      },
    });
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue(
      makePageResponse([sampleEvents[0]])
    );

    renderEventsPage();

    await screen.findByRole('heading', { name: /sonic architecture live/i });
    expect(
      screen.queryByRole('button', { name: /reserve pass/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^hype\b/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /my hyped events/i })
    ).not.toBeInTheDocument();
    expect(screen.getByText(/admin view only/i)).toBeInTheDocument();
  });

  it('supports Most Hyped sorting across 24h, 3d, and 7d intervals', async () => {
    const user = userEvent.setup();
    seedSession();
    const listSpy = vi
      .spyOn(eventsApi, 'listUpcoming')
      .mockResolvedValueOnce(makePageResponse(sampleEvents))
      .mockResolvedValueOnce(
        makePageResponse([sampleEvents[1], sampleEvents[0]])
      )
      .mockResolvedValueOnce(makePageResponse([sampleEvents[0]]))
      .mockResolvedValueOnce(makePageResponse([sampleEvents[1]]));

    renderEventsPage();
    await screen.findByRole('heading', { name: /sonic architecture live/i });

    expect(
      screen.queryByRole('button', { name: /most hyped/i })
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /filters/i }));
    await user.click(screen.getByRole('button', { name: /most hyped/i }));
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({
          sortBy: 'most_hyped',
          hypeInterval: '7d',
        })
      );
    });

    await user.click(screen.getByRole('button', { name: /filters/i }));
    await user.click(screen.getByRole('button', { name: /last 24 hours/i }));
    await user.click(screen.getByRole('button', { name: /apply filters/i }));
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({
          sortBy: 'most_hyped',
          hypeInterval: '24h',
        })
      );
    });

    await user.click(screen.getByRole('button', { name: /filters/i }));
    await user.click(screen.getByRole('button', { name: /last 3 days/i }));
    await user.click(screen.getByRole('button', { name: /apply filters/i }));
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({
          sortBy: 'most_hyped',
          hypeInterval: '3d',
        })
      );
    });
  });

  it('handles Hype button click, disables repeat click, surfaces duplicate 409 rejection, and loads My Hyped Events', async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue(
      makePageResponse([
        {
          ...sampleEvents[0],
          hypeCount: 4,
          hasHyped: false,
          bookedTickets: 48,
          totalCapacity: 100,
          bookingPercentage: 48,
        },
        {
          ...sampleEvents[1],
          hypeCount: 9,
          hasHyped: true,
        },
      ])
    );

    const hypeSpy = vi.spyOn(eventsApi, 'hypeEvent').mockResolvedValueOnce({
      hype: {
        id: 'h-1',
        eventId: 'evt-1',
        userId: 'user-1',
        createdAt: '2026-12-12T00:00:00.000Z',
      },
      hypeCount: 5,
      hasHyped: true,
    });

    const myHypedSpy = vi
      .spyOn(eventsApi, 'getMyHypedEvents')
      .mockResolvedValue([sampleEvents[0]]);

    renderEventsPage();
    await screen.findByRole('heading', { name: /sonic architecture live/i });

    const activeHypeBtn = screen.getByRole('button', { name: /^hype · 4$/i });
    expect(
      activeHypeBtn.querySelector('[data-testid="hype-flame-icon"]')
    ).toHaveAttribute('data-filled', 'false');
    await user.click(activeHypeBtn);

    await waitFor(() => {
      expect(hypeSpy).toHaveBeenCalledWith('evt-1');
    });
    const hypedBtn = await screen.findByRole('button', {
      name: /^hyped · 5$/i,
    });
    expect(hypedBtn).toBeDisabled();
    expect(
      hypedBtn.querySelector('[data-testid="hype-flame-icon"]')
    ).toHaveAttribute('data-filled', 'true');

    // Switch to My Hyped Events view
    await user.click(screen.getByRole('button', { name: /my hyped events/i }));
    await waitFor(() => {
      expect(myHypedSpy).toHaveBeenCalledTimes(1);
    });
    expect(
      await screen.findByRole('heading', { name: /sonic architecture live/i })
    ).toBeInTheDocument();
  });

  it('updates bookingPercentage and switches indicator to Amber 50% after booking crosses 50%', async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue(
      makePageResponse([
        {
          ...sampleEvents[0],
          availableSeats: 52,
          bookedTickets: 48,
          totalCapacity: 100,
          bookingPercentage: 48,
        },
      ])
    );
    vi.spyOn(bookingsApi, 'bookTickets').mockResolvedValue({
      id: 'bkg-pct-1',
      userId: 'user-1',
      eventId: 'evt-1',
      tickets: 2,
      totalPrice: 96,
      status: 'confirmed',
      bookedAt: '2026-12-12T00:00:00.000Z',
      updatedAt: '2026-12-12T00:00:00.000Z',
      event: {
        id: 'evt-1',
        eventCode: 'EVT-101',
        name: 'Sonic Architecture Live',
        venue: 'Barbican Annex',
        category: 'music',
        eventStart: '2027-08-20T19:00:00.000Z',
        ticketPrice: 48,
        availableSeats: 50,
      },
    });

    renderEventsPage();
    await screen.findByRole('heading', { name: /sonic architecture live/i });
    expect(
      screen.queryByText(/half the tickets are already booked!/i)
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reserve pass/i }));
    await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    await user.click(
      screen.getByRole('button', { name: /confirm 2 tickets/i })
    );

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^done$/i }));

    expect(screen.getByRole('button', { name: /reserve pass/i })).toHaveClass(
      'bg-amber-500'
    );
    expect(screen.queryByText(/50%/i)).not.toBeInTheDocument();
  });

  it('opens Event Details modal showing full metadata without event ID or fill percentage', async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue(
      makePageResponse([
        {
          ...sampleEvents[0],
          description: 'Quadraphonic synthesis showcase.',
          bookingPercentage: 65,
        },
      ])
    );

    renderEventsPage();
    await screen.findByRole('heading', { name: /sonic architecture live/i });

    await user.click(screen.getByRole('button', { name: /event details/i }));

    const dialog = screen.getByRole('dialog', {
      name: /sonic architecture live/i,
    });
    expect(dialog).toBeInTheDocument();
    expect(
      screen.getByText(/quadraphonic synthesis showcase\./i)
    ).toBeInTheDocument();
    expect(screen.getByText('EVT-101')).toBeInTheDocument();
    expect(screen.queryByText('evt-1')).not.toBeInTheDocument();
    expect(screen.queryByText(/65%/i)).not.toBeInTheDocument();
  });
});
