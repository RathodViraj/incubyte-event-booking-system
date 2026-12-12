import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiClientError,
  apiRequest,
  resolveAssetUrl,
  setTokenRefreshHandler,
  setUnauthorizedHandler,
} from './client';
import {
  clearAuthSession,
  saveAuthSession,
} from '../features/auth/authStorage';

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

describe('apiRequest client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearAuthSession();
    setUnauthorizedHandler(null);
    setTokenRefreshHandler(null);
  });

  afterEach(() => {
    clearAuthSession();
    setUnauthorizedHandler(null);
    setTokenRefreshHandler(null);
  });

  it('attaches Bearer token from cookie when authenticated and unwraps data', async () => {
    const token = createValidToken();
    saveAuthSession({
      token,
      user: {
        id: 'user-1',
        name: 'Ada',
        email: 'ada@example.com',
        role: 'user',
        createdAt: '2026-12-10T00:00:00.000Z',
        updatedAt: '2026-12-10T00:00:00.000Z',
      },
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: { bookings: [] },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const data = await apiRequest<{ bookings: unknown[] }>('/bookings/me');

    expect(data).toEqual({ bookings: [] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/bookings\/me$/);
    expect((init.headers as Headers).get('Authorization')).toBe(
      `Bearer ${token}`
    );
  });

  it('throws ApiClientError with backend code, message, and details on API failure', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 422,
      json: async () => ({
        success: false,
        error: {
          code: 10008,
          message: 'Validation failed',
          details: [{ path: 'email', message: 'Invalid email format' }],
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      apiRequest('/auth/register', {
        method: 'POST',
        body: { name: 'Ada', email: 'bad', password: 'password123' },
        auth: false,
      })
    ).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 422,
      code: 10008,
      message: 'Validation failed',
      details: [{ path: 'email', message: 'Invalid email format' }],
    });
  });

  it('invokes unauthorized handler on 401 when auth is enabled', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({
        success: false,
        error: {
          code: 20003,
          message: 'Authentication token has expired',
          details: [],
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/bookings/me')).rejects.toBeInstanceOf(
      ApiClientError
    );
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('does not invoke unauthorized handler on login 401 when auth is false', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({
        success: false,
        error: {
          code: 20010,
          message: 'Invalid email or password',
          details: [],
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      apiRequest('/auth/login', {
        method: 'POST',
        body: { email: 'ada@example.com', password: 'wrong' },
        auth: false,
      })
    ).rejects.toBeInstanceOf(ApiClientError);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('resolves Cloudinary HTTPS URLs, protocol-relative URLs, blob/data URIs, and local relative paths cleanly', () => {
    const cloudinaryUrl =
      'https://res.cloudinary.com/demo-cloud/image/upload/v1/billet/events/evt-1/cover.png';

    expect(resolveAssetUrl(cloudinaryUrl)).toBe(cloudinaryUrl);
    expect(
      resolveAssetUrl('//res.cloudinary.com/demo-cloud/image/upload/img.png')
    ).toBe('https://res.cloudinary.com/demo-cloud/image/upload/img.png');
    expect(resolveAssetUrl('blob:http://localhost:5173/abc')).toBe(
      'blob:http://localhost:5173/abc'
    );
    expect(resolveAssetUrl('data:image/png;base64,AAA')).toBe(
      'data:image/png;base64,AAA'
    );
    expect(resolveAssetUrl('/api/uploads/events/evt-1/a.png')).toMatch(
      /\/api\/uploads\/events\/evt-1\/a\.png$/
    );
    expect(resolveAssetUrl('')).toBe('');
  });

  it('automatically refreshes access token once on 401 and retries request cleanly', async () => {
    const expiredToken = createValidToken();
    const freshToken = `${createValidToken()}fresh`;
    saveAuthSession({
      token: expiredToken,
      user: {
        id: 'user-1',
        name: 'Ada',
        email: 'ada@example.com',
        role: 'user',
        createdAt: '2026-12-10T00:00:00.000Z',
        updatedAt: '2026-12-10T00:00:00.000Z',
      },
    });

    const refreshHandler = vi.fn().mockResolvedValue(freshToken);
    setTokenRefreshHandler(refreshHandler);
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({
          success: false,
          error: {
            code: 20003,
            message: 'Authentication token has expired',
            details: [],
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: { bookings: [] },
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const result = await apiRequest<{ bookings: unknown[] }>('/bookings/me');
    expect(result).toEqual({ bookings: [] });
    expect(refreshHandler).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(
      (fetchMock.mock.calls[1][1].headers as Headers).get('Authorization')
    ).toBe(`Bearer ${freshToken}`);
  });
});
