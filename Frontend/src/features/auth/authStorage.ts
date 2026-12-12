import type { User, UserRole } from '../../types/api';
import { deleteCookie, getCookie, setCookie } from '../../utils/cookies';

export const AUTH_TOKEN_COOKIE = 'billet_auth_token';
export const AUTH_USER_COOKIE = 'billet_auth_user';
const DEFAULT_MAX_AGE_SECONDS = 60 * 60 * 24;

export interface JwtClaims {
  sub: string;
  email: string;
  role: UserRole;
  exp?: number;
}

export interface AuthSession {
  token: string;
  user: User;
}

function isValidRole(value: unknown): value is UserRole {
  return value === 'user' || value === 'admin' || value === 'event_staff';
}

function decodeBase64Url(segment: string): string {
  const padded = segment
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(segment.length / 4) * 4, '=');
  return atob(padded);
}

export function decodeJwtPayload(token: string): JwtClaims | null {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) {
    return null;
  }

  try {
    const decoded = JSON.parse(decodeBase64Url(parts[1])) as Record<
      string,
      unknown
    >;
    if (
      typeof decoded.sub !== 'string' ||
      typeof decoded.email !== 'string' ||
      !isValidRole(decoded.role)
    ) {
      return null;
    }

    return {
      sub: decoded.sub,
      email: decoded.email,
      role: decoded.role,
      exp: typeof decoded.exp === 'number' ? decoded.exp : undefined,
    };
  } catch {
    return null;
  }
}

export function isTokenExpired(
  token: string,
  nowMs: number = Date.now()
): boolean {
  const claims = decodeJwtPayload(token);
  if (!claims) {
    return true;
  }

  if (typeof claims.exp !== 'number') {
    return false;
  }

  return claims.exp * 1000 <= nowMs;
}

function computeCookieMaxAge(token: string): number {
  const claims = decodeJwtPayload(token);
  if (!claims?.exp) {
    return DEFAULT_MAX_AGE_SECONDS;
  }

  const remainingSeconds = Math.floor(claims.exp - Date.now() / 1000);
  return remainingSeconds > 0 ? remainingSeconds : 0;
}

function parseUserCookie(raw: string | null): User | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<User>;
    if (
      typeof parsed.id === 'string' &&
      typeof parsed.name === 'string' &&
      typeof parsed.email === 'string' &&
      isValidRole(parsed.role)
    ) {
      return {
        id: parsed.id,
        name: parsed.name,
        email: parsed.email,
        role: parsed.role,
        createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : '',
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveAuthSession(session: AuthSession): void {
  const maxAgeSeconds = computeCookieMaxAge(session.token);
  setCookie(AUTH_TOKEN_COOKIE, session.token, { maxAgeSeconds });
  setCookie(AUTH_USER_COOKIE, JSON.stringify(session.user), { maxAgeSeconds });
}

export function getAuthToken(): string | null {
  const token = getCookie(AUTH_TOKEN_COOKIE);
  if (!token) {
    return null;
  }

  if (isTokenExpired(token)) {
    clearAuthSession();
    return null;
  }

  return token;
}

export function loadAuthSession(): AuthSession | null {
  const token = getAuthToken();
  if (!token) {
    return null;
  }

  const claims = decodeJwtPayload(token);
  if (!claims) {
    clearAuthSession();
    return null;
  }

  const cookieUser = parseUserCookie(getCookie(AUTH_USER_COOKIE));
  if (cookieUser && cookieUser.id === claims.sub) {
    return {
      token,
      user: cookieUser,
    };
  }

  const fallbackName = claims.email.split('@')[0] || 'Member';
  return {
    token,
    user: {
      id: claims.sub,
      name: fallbackName,
      email: claims.email,
      role: claims.role,
      createdAt: '',
      updatedAt: '',
    },
  };
}

export function clearAuthSession(): void {
  deleteCookie(AUTH_TOKEN_COOKIE);
  deleteCookie(AUTH_USER_COOKIE);
}
