import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAuthSession,
  saveAuthSession,
} from '../features/auth/authStorage';
import { bookingsApi } from './bookingsApi';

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

const sampleBooking = {
  id: 'bkg-1',
  userId: 'user-1',
  eventId: 'evt-1',
  tickets: 2,
  totalPrice: 150,
  status: 'confirmed' as const,
  bookedAt: '2026-12-11T10:00:00.000Z',
  updatedAt: '2026-12-11T10:00:00.000Z',
  event: {
    id: 'evt-1',
    eventCode: 'CONF-2027',
    name: 'TypeScript Summit',
    venue: 'Grand Hall',
    category: 'conference',
    eventStart: '2027-05-15T18:00:00.000Z',
    ticketPrice: 75,
    availableSeats: 98,
  },
};

describe('bookingsApi', () => {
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

  it('books tickets via POST /events/:id/book', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        success: true,
        data: { booking: sampleBooking },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const booking = await bookingsApi.bookTickets('evt-1', 2);

    expect(booking).toEqual(sampleBooking);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/events\/evt-1\/book$/);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ tickets: 2 });
  });

  it('lists current user bookings via GET /bookings/me', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: { bookings: [sampleBooking] },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const bookings = await bookingsApi.getMyBookings();

    expect(bookings).toEqual([sampleBooking]);
    const [url] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/bookings\/me$/);
  });

  it('cancels a booking via POST /bookings/:id/cancel', async () => {
    const cancelled = { ...sampleBooking, status: 'cancelled' as const };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: { booking: cancelled },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const booking = await bookingsApi.cancelBooking('bkg-1');

    expect(booking.status).toBe('cancelled');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/bookings\/bkg-1\/cancel$/);
    expect(init.method).toBe('POST');
  });
});
