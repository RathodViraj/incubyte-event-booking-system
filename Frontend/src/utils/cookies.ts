export interface CookieOptions {
  maxAgeSeconds?: number;
  path?: string;
  sameSite?: 'Lax' | 'Strict' | 'None';
  secure?: boolean;
}

export function setCookie(
  name: string,
  value: string,
  options: CookieOptions = {}
): void {
  if (typeof document === 'undefined') {
    return;
  }

  const path = options.path ?? '/';
  const sameSite = options.sameSite ?? 'Lax';
  const isHttps =
    typeof window !== 'undefined' && window.location.protocol === 'https:';
  const secure = options.secure ?? isHttps;

  const segments = [
    `${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
    `path=${path}`,
    `SameSite=${sameSite}`,
  ];

  if (typeof options.maxAgeSeconds === 'number') {
    segments.push(`max-age=${Math.max(0, Math.floor(options.maxAgeSeconds))}`);
  }

  if (secure) {
    segments.push('Secure');
  }

  document.cookie = segments.join('; ');
}

export function getCookie(name: string): string | null {
  if (typeof document === 'undefined' || !document.cookie) {
    return null;
  }

  const encodedPrefix = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split(';');

  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(encodedPrefix)) {
      const rawValue = trimmed.slice(encodedPrefix.length);
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }

  return null;
}

export function deleteCookie(name: string, path = '/'): void {
  if (typeof document === 'undefined') {
    return;
  }

  document.cookie = `${encodeURIComponent(name)}=; path=${path}; max-age=0; SameSite=Lax`;
}
