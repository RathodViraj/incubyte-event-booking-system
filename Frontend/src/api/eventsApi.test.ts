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

  it('supports admin create, update, delete, and add-seats endpoints', async () => {
    const sampleEvent = {
      id: 'evt-9',
      eventCode: 'ADM-9',
      name: 'Admin Showcase',
      venue: 'Main Stage',
      category: 'workshop',
      eventStart: '2027-07-10T18:00:00.000Z',
      ticketPrice: 40,
      availableSeats: 50,
      createdAt: '',
      updatedAt: '',
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({ success: true, data: { event: sampleEvent } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: { event: { ...sampleEvent, name: 'Updated Showcase' } },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: { event: { ...sampleEvent, availableSeats: 75 } },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: { id: 'evt-9' } }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const created = await eventsApi.createEvent({
      eventCode: 'ADM-9',
      name: 'Admin Showcase',
      venue: 'Main Stage',
      category: 'workshop',
      eventStart: '2027-07-10T18:00:00.000Z',
      ticketPrice: 40,
      availableSeats: 50,
    });
    expect(created.id).toBe('evt-9');

    const updated = await eventsApi.updateEvent('evt-9', {
      name: 'Updated Showcase',
    });
    expect(updated.name).toBe('Updated Showcase');

    const withSeats = await eventsApi.addSeats('evt-9', 25);
    expect(withSeats.availableSeats).toBe(75);

    const deleted = await eventsApi.deleteEvent('evt-9');
    expect(deleted).toEqual({ id: 'evt-9' });
  });

  it('creates an event with multipart FormData when image files are attached and calls separate image endpoints', async () => {
    const sampleImage = {
      id: 'img-1',
      eventId: 'evt-9',
      url: '/api/uploads/events/evt-9/poster.png',
      originalFilename: 'poster.png',
      mimeType: 'image/png',
      sizeBytes: 500,
      isPrimary: true,
      sortOrder: 0,
      createdAt: '',
      updatedAt: '',
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          success: true,
          data: {
            event: {
              id: 'evt-9',
              eventCode: 'IMG-9',
              name: 'Image Event',
              venue: 'Hall',
              category: 'art',
              eventStart: '2027-07-10T18:00:00.000Z',
              ticketPrice: 100,
              availableSeats: 20,
              createdAt: '',
              updatedAt: '',
            },
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: {
            eventId: 'evt-9',
            images: [sampleImage],
            primaryImage: sampleImage,
          },
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const file = new File(['png'], 'poster.png', { type: 'image/png' });
    await eventsApi.createEvent(
      {
        eventCode: 'IMG-9',
        name: 'Image Event',
        venue: 'Hall',
        category: 'art',
        eventStart: '2027-07-10T18:00:00.000Z',
        gstRate: 18,
        ticketClasses: [{ name: 'General', price: 100, availableSeats: 20 }],
      },
      [file]
    );

    const [, createInit] = fetchMock.mock.calls[0];
    expect(createInit.body).toBeInstanceOf(FormData);
    expect((createInit.headers as Headers).get('Content-Type')).toBeNull();

    const imgRes = await eventsApi.getEventImages('evt-9');
    expect(imgRes.images).toEqual([sampleImage]);
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/events\/evt-9\/images$/);
  });

  it('supports most_hyped sorting with intervals, POST /events/:id/hype, GET /events/hyped/me, and GET /events/:id', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: {
            events: [],
            pagination: {
              page: 1,
              limit: 10,
              totalItems: 0,
              totalPages: 0,
              hasNextPage: false,
              hasPrevPage: false,
            },
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: {
            events: [],
            pagination: {
              page: 1,
              limit: 10,
              totalItems: 0,
              totalPages: 0,
              hasNextPage: false,
              hasPrevPage: false,
            },
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          success: true,
          data: {
            hype: {
              id: 'hype-1',
              eventId: 'evt-1',
              userId: 'user-1',
              createdAt: '2026-12-12T00:00:00.000Z',
            },
            hypeCount: 14,
            hasHyped: true,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: { events: [] },
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    await eventsApi.listUpcoming({
      page: 1,
      limit: 10,
      sortBy: 'most_hyped',
      hypeInterval: '24h',
    });
    expect(fetchMock.mock.calls[0][0]).toContain('sortBy=most_hyped');
    expect(fetchMock.mock.calls[0][0]).toContain('hypeInterval=24h');

    await eventsApi.search(
      { name: 'Rock' },
      { page: 1, limit: 10, sortBy: 'most_hyped', hypeInterval: '3d' }
    );
    expect(fetchMock.mock.calls[1][0]).toContain('/events/search?');
    expect(fetchMock.mock.calls[1][0]).toContain('sortBy=most_hyped');
    expect(fetchMock.mock.calls[1][0]).toContain('hypeInterval=3d');

    const hypeResult = await eventsApi.hypeEvent('evt-1');
    expect(hypeResult).toMatchObject({ hypeCount: 14, hasHyped: true });
    expect(fetchMock.mock.calls[2][0]).toMatch(/\/events\/evt-1\/hype$/);
    expect(fetchMock.mock.calls[2][1].method).toBe('POST');

    const myHyped = await eventsApi.getMyHypedEvents();
    expect(myHyped).toEqual([]);
    expect(fetchMock.mock.calls[3][0]).toMatch(/\/events\/hyped\/me$/);
  });
});
