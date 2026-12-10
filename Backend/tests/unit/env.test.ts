import { validateEnv } from '../../src/config/env';

describe('Environment validation', () => {
  const validBase = {
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/db?sslmode=require',
  };

  it('applies defaults for NODE_ENV, PORT, and CORS_ORIGIN when omitted', () => {
    const env = validateEnv(validBase);

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(5000);
    expect(env.CORS_ORIGIN).toBe('http://localhost:5173');
    expect(env.DATABASE_URL).toBe(validBase.DATABASE_URL);
  });

  it('parses explicit valid environment variables', () => {
    const env = validateEnv({
      NODE_ENV: 'production',
      PORT: '8080',
      CORS_ORIGIN: 'https://events.example.com',
      DATABASE_URL: validBase.DATABASE_URL,
    });

    expect(env.NODE_ENV).toBe('production');
    expect(env.PORT).toBe(8080);
    expect(env.CORS_ORIGIN).toBe('https://events.example.com');
  });

  it('throws when DATABASE_URL is missing or blank', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/i);
    expect(() => validateEnv({ DATABASE_URL: '   ' })).toThrow(/DATABASE_URL/i);
  });

  it('throws when PORT is not a valid port number', () => {
    expect(() => validateEnv({ ...validBase, PORT: 'abc' })).toThrow(/PORT/i);
    expect(() => validateEnv({ ...validBase, PORT: '0' })).toThrow(/PORT/i);
    expect(() => validateEnv({ ...validBase, PORT: '70000' })).toThrow(/PORT/i);
  });

  it('throws when NODE_ENV is not one of development, test, production', () => {
    expect(() => validateEnv({ ...validBase, NODE_ENV: 'staging' })).toThrow(
      /NODE_ENV/i
    );
  });
});
