import { afterEach, describe, expect, it } from 'vitest';
import { deleteCookie, getCookie, setCookie } from './cookies';

function clearAllCookies() {
  document.cookie.split(';').forEach((cookie) => {
    const eqPos = cookie.indexOf('=');
    const name = (eqPos > -1 ? cookie.slice(0, eqPos) : cookie).trim();
    if (name) {
      document.cookie = `${name}=; max-age=0; path=/`;
    }
  });
}

describe('cookies utility', () => {
  afterEach(() => {
    clearAllCookies();
  });

  it('sets and reads a cookie value with special characters', () => {
    setCookie('sample_key', 'hello world=123&456', { maxAgeSeconds: 3600 });

    expect(getCookie('sample_key')).toBe('hello world=123&456');
  });

  it('returns null when the requested cookie does not exist', () => {
    expect(getCookie('missing_cookie')).toBeNull();
  });

  it('deletes an existing cookie', () => {
    setCookie('token_cookie', 'abc.def.ghi');
    expect(getCookie('token_cookie')).toBe('abc.def.ghi');

    deleteCookie('token_cookie');
    expect(getCookie('token_cookie')).toBeNull();
  });

  it('does not confuse prefix-matching cookie names', () => {
    setCookie('auth_token_v2', 'v2-value');

    expect(getCookie('auth_token')).toBeNull();
    expect(getCookie('auth_token_v2')).toBe('v2-value');
  });
});
