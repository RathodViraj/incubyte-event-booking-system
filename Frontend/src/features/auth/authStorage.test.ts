import { afterEach, describe, expect, it } from 'vitest';
import {
  clearAuthSession,
  decodeJwtPayload,
  getAuthToken,
  getRefreshToken,
  isTokenExpired,
  loadAuthSession,
  saveAuthSession,
} from './authStorage';
import type { User } from '../../types/api';

function createJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const body = btoa(JSON.stringify(payload))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${header}.${body}.signature`;
}

const sampleUser: User = {
  id: 'user-1',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  role: 'user',
  createdAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
};

describe('authStorage (cookie-backed JWT persistence)', () => {
  afterEach(() => {
    clearAuthSession();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('stores JWT token and user in cookies and never in localStorage or sessionStorage', () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const token = createJwt({
      sub: sampleUser.id,
      email: sampleUser.email,
      role: sampleUser.role,
      exp: futureExp,
    });

    saveAuthSession({ token, user: sampleUser });

    expect(getAuthToken()).toBe(token);
    expect(document.cookie).toContain('billet_auth_token=');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);

    const restored = loadAuthSession();
    expect(restored).toEqual({
      token,
      user: sampleUser,
    });
  });

  it('restores minimal user info from JWT payload if user cookie is absent', () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const token = createJwt({
      sub: 'admin-9',
      email: 'admin@example.com',
      role: 'admin',
      exp: futureExp,
    });

    document.cookie = `billet_auth_token=${encodeURIComponent(token)}; path=/`;

    const restored = loadAuthSession();
    expect(restored).not.toBeNull();
    expect(restored?.token).toBe(token);
    expect(restored?.user.id).toBe('admin-9');
    expect(restored?.user.email).toBe('admin@example.com');
    expect(restored?.user.role).toBe('admin');
  });

  it('clears cookies and returns null when stored JWT is expired', () => {
    const pastExp = Math.floor(Date.now() / 1000) - 60;
    const expiredToken = createJwt({
      sub: sampleUser.id,
      email: sampleUser.email,
      role: sampleUser.role,
      exp: pastExp,
    });

    saveAuthSession({ token: expiredToken, user: sampleUser });
    expect(isTokenExpired(expiredToken)).toBe(true);

    const restored = loadAuthSession();
    expect(restored).toBeNull();
    expect(getAuthToken()).toBeNull();
  });

  it('clears cookies and returns null when stored token is malformed', () => {
    document.cookie = `billet_auth_token=not-a-jwt; path=/`;

    expect(decodeJwtPayload('not-a-jwt')).toBeNull();
    expect(loadAuthSession()).toBeNull();
    expect(getAuthToken()).toBeNull();
  });

  it('clearAuthSession removes both auth cookies', () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const token = createJwt({
      sub: sampleUser.id,
      email: sampleUser.email,
      role: sampleUser.role,
      exp: futureExp,
    });

    saveAuthSession({ token, user: sampleUser });
    clearAuthSession();

    expect(getAuthToken()).toBeNull();
    expect(loadAuthSession()).toBeNull();
  });

  it('persists 7-day refresh token cookie separately and preserves it if access token expires', () => {
    const accessExp = Math.floor(Date.now() / 1000) - 60;
    const refreshExp = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60;
    const expiredAccessToken = createJwt({
      sub: sampleUser.id,
      email: sampleUser.email,
      role: sampleUser.role,
      exp: accessExp,
    });
    const refreshToken = createJwt({
      sub: sampleUser.id,
      email: sampleUser.email,
      role: sampleUser.role,
      exp: refreshExp,
    });

    saveAuthSession({
      token: expiredAccessToken,
      refreshToken,
      user: sampleUser,
    });

    expect(getAuthToken()).toBeNull();
    expect(getRefreshToken()).toBe(refreshToken);

    clearAuthSession();
    expect(getRefreshToken()).toBeNull();
  });
});
