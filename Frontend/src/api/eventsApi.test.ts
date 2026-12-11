import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAuthSession,
  saveAuthSession,
} from '../features/auth/authStorage';
import { eventsApi } from './eventsApi';

function createValidToken(): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: 'user-1',
      email: 'ada@example.com',
      role: 'user',
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  );
  return `${header}.${payload}.sig`;
}

describe('eventsApi', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    saveAuthSession({
      token: createValidToken(),
      user: {
        id: 'user-1',
        name: 'Ada',
        email: 'ada@example.com',
        role: 'user',
        createdAt: '',
        updatedAt: '',
      },
    });
  });

  afterEach(() => {
    clearAuthSession();
  });

  it('fetches paginated upcoming events from GET /events with default page=1 and limit=10', async () => {
    const mockEvents = [
      {
        id: 'evt-1',
        eventCode: 'CONF-2027',
        name: 'TypeScript Summit',
        venue: 'Grand Hall',
        category: 'conference',
        eventStart: '2027-05-15T18:00:00.000Z',
        ticketPrice: 99.5,
        availableSeats: 120,
        createdAt: '',
        updatedAt: '',
      },
    ];
    const mockPagination = {
      page: 1,
      limit: 10,
      totalItems: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: { events: mockEvents, pagination: mockPagination },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await eventsApi.listUpcoming();

    expect(result).toEqual({
      events: mockEvents,
      pagination: mockPagination,
    });
    const [url] = fetchMock.mock.calls[0];
    const parsedUrl = new URL(url as string);
    expect(parsedUrl.pathname).toMatch(/\/events$/);
    expect(parsedUrl.searchParams.get('page')).toBe('1');
    expect(parsedUrl.searchParams.get('limit')).toBe('10');
  });

  it('builds search and pagination query parameters accurately for GET /events/search', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: {
          events: [],
          pagination: {
            page: 2,
            limit: 10,
            totalItems: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPrevPage: true,
          },
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await eventsApi.search(
      {
        name: '  Summit ',
        venue: 'Grand Hall',
        category: 'conference',
        startDate: '2027-05-01',
        endDate: '2027-05-31',
        minPrice: '20',
        maxPrice: '150',
      },
      { page: 2, limit: 10 }
    );

    const [url] = fetchMock.mock.calls[0];
    const parsedUrl = new URL(url as string);
    expect(parsedUrl.pathname).toMatch(/\/events\/search$/);
    expect(parsedUrl.searchParams.get('name')).toBe('Summit');
    expect(parsedUrl.searchParams.get('venue')).toBe('Grand Hall');
    expect(parsedUrl.searchParams.get('category')).toBe('conference');
    expect(parsedUrl.searchParams.get('startDate')).toBe('2027-05-01');
    expect(parsedUrl.searchParams.get('endDate')).toBe('2027-05-31');
    expect(parsedUrl.searchParams.get('minPrice')).toBe('20');
    expect(parsedUrl.searchParams.get('maxPrice')).toBe('150');
    expect(parsedUrl.searchParams.get('page')).toBe('2');
    expect(parsedUrl.searchParams.get('limit')).toBe('10');
  });

  it('omits empty filters and delegates to /events with pagination when all filters are blank', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: {
          events: [],
          pagination: {
            page: 3,
            limit: 10,
            totalItems: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPrevPage: true,
          },
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await eventsApi.search(
      {
        name: '   ',
        venue: '',
        category: '',
        startDate: '',
        endDate: '',
        minPrice: '',
        maxPrice: '',
      },
      { page: 3 }
    );

    const [url] = fetchMock.mock.calls[0];
    const parsedUrl = new URL(url as string);
    expect(parsedUrl.pathname).toMatch(/\/events$/);
    expect(parsedUrl.searchParams.get('page')).toBe('3');
    expect(parsedUrl.searchParams.get('limit')).toBe('10');
  });
});
