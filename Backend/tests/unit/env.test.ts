import { validateEnv } from '../../src/config/env';

describe('Environment validation', () => {
  const validBase = {
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/db?sslmode=require',
    JWT_SECRET: 'super-secret-jwt-key-at-least-16-chars',
  };

  it('applies defaults for NODE_ENV, PORT, CORS_ORIGIN, and JWT_EXPIRES_IN when omitted', () => {
    const env = validateEnv(validBase);

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(5000);
    expect(env.CORS_ORIGIN).toBe('http://localhost:5173');
    expect(env.DATABASE_URL).toBe(validBase.DATABASE_URL);
    expect(env.JWT_SECRET).toBe(validBase.JWT_SECRET);
    expect(env.JWT_EXPIRES_IN).toBe('1d');
    expect(env.JWT_REFRESH_EXPIRES_IN).toBe('7d');
  });

  it('parses explicit valid environment variables', () => {
    const env = validateEnv({
      NODE_ENV: 'production',
      PORT: '8080',
      CORS_ORIGIN: 'https://events.example.com',
      DATABASE_URL: validBase.DATABASE_URL,
      REDIS_URL: 'redis://localhost:6379',
      JWT_SECRET: validBase.JWT_SECRET,
      JWT_EXPIRES_IN: '12h',
      JWT_REFRESH_EXPIRES_IN: '7d',
    });

    expect(env.NODE_ENV).toBe('production');
    expect(env.PORT).toBe(8080);
    expect(env.CORS_ORIGIN).toBe('https://events.example.com');
    expect(env.REDIS_URL).toBe('redis://localhost:6379');
    expect(env.JWT_EXPIRES_IN).toBe('12h');
    expect(env.JWT_REFRESH_EXPIRES_IN).toBe('7d');
  });

  it('throws when DATABASE_URL is missing or blank', () => {
    expect(() => validateEnv({ JWT_SECRET: validBase.JWT_SECRET })).toThrow(
      /DATABASE_URL/i
    );
    expect(() => validateEnv({ ...validBase, DATABASE_URL: '   ' })).toThrow(
      /DATABASE_URL/i
    );
  });

  it('throws when JWT_SECRET is missing or too short', () => {
    expect(() => validateEnv({ DATABASE_URL: validBase.DATABASE_URL })).toThrow(
      /JWT_SECRET/i
    );
    expect(() => validateEnv({ ...validBase, JWT_SECRET: 'short' })).toThrow(
      /JWT_SECRET/i
    );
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

  it('validates Cloudinary configuration when IMAGE_STORAGE_PROVIDER is cloudinary', () => {
    const env = validateEnv({
      ...validBase,
      IMAGE_STORAGE_PROVIDER: 'cloudinary',
      CLOUDINARY_CLOUD_NAME: 'demo-cloud',
      CLOUDINARY_API_KEY: '123456789',
      CLOUDINARY_API_SECRET: 'super-secret',
    });

    expect(env.IMAGE_STORAGE_PROVIDER).toBe('cloudinary');
    expect(env.CLOUDINARY_CLOUD_NAME).toBe('demo-cloud');
    expect(env.CLOUDINARY_FOLDER).toBe('billet');

    expect(() =>
      validateEnv({
        ...validBase,
        IMAGE_STORAGE_PROVIDER: 'cloudinary',
        CLOUDINARY_CLOUD_NAME: 'demo-cloud',
      })
    ).toThrow(/CLOUDINARY_API_KEY|CLOUDINARY_API_SECRET/i);
  });
});
