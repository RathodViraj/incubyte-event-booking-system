import 'dotenv/config';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import prisma from '../../src/config/database';
import { closeDefaultRedisClient } from '../../src/config/redis';
import { ERRORS } from '../../src/errors';

jest.setTimeout(60000);

describe('Refresh tokens (7d TTL) & Redis token blacklisting (integration)', () => {
  const testSecret =
    process.env.JWT_SECRET || 'integration-test-jwt-secret-32-chars';
  const createdEmails: string[] = [];

  const uniqueEmail = (prefix: string) =>
    `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

  async function seedUser(role: 'user' | 'admin' | 'event_staff' = 'user') {
    const email = uniqueEmail(`refresh-${role}`);
    createdEmails.push(email);
    const password = 'Password123!';
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name: `Refresh ${role}`,
        email,
        passwordHash,
        role,
      },
    });
    return { user, password };
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = testSecret;
    await prisma.$connect();
  });

  afterAll(async () => {
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails.splice(0) } },
      });
    }
    await prisma.$disconnect();
    await closeDefaultRedisClient();
  });

  it('issues 7-day refresh token on login, rotates tokens on /auth/refresh, and blacklists used refresh tokens in Redis', async () => {
    const app = createApp();
    const { user, password } = await seedUser('user');

    const loginRes = await request(app).post('/api/auth/login').send({
      email: user.email,
      password,
    });

    expect(loginRes.status).toBe(200);
    expect(typeof loginRes.body.data.token).toBe('string');
    expect(typeof loginRes.body.data.refreshToken).toBe('string');

    const decodedRefresh = jwt.verify(
      loginRes.body.data.refreshToken,
      testSecret
    ) as {
      sub: string;
      iat: number;
      exp: number;
      jti: string;
      type: string;
    };
    expect(decodedRefresh.sub).toBe(user.id);
    expect(decodedRefresh.type).toBe('refresh');
    expect(typeof decodedRefresh.jti).toBe('string');
    // 7 days = 604800 seconds
    expect(decodedRefresh.exp - decodedRefresh.iat).toBe(7 * 24 * 60 * 60);

    // Refresh token must NOT work on protected routes as a Bearer token
    const refreshAsBearer = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${loginRes.body.data.refreshToken}`);
    expect(refreshAsBearer.status).toBe(401);

    // Access token must NOT work on /api/auth/refresh
    const accessAsRefresh = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: loginRes.body.data.token });
    expect(accessAsRefresh.status).toBe(401);
    expect(accessAsRefresh.body.error.code).toBe(
      ERRORS.INVALID_REFRESH_TOKEN.errorCode
    );

    // Rotate refresh token
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: loginRes.body.data.refreshToken });

    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.success).toBe(true);
    expect(typeof refreshRes.body.data.token).toBe('string');
    expect(typeof refreshRes.body.data.refreshToken).toBe('string');
    expect(refreshRes.body.data.refreshToken).not.toBe(
      loginRes.body.data.refreshToken
    );

    // New access token works on protected endpoint
    const bookingsRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${refreshRes.body.data.token}`);
    expect(bookingsRes.status).toBe(200);

    // Reusing old rotated refresh token is rejected via Redis blacklist
    const replayRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: loginRes.body.data.refreshToken });
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.code).toBe(ERRORS.TOKEN_REVOKED.errorCode);
  });

  it('blacklists both access and refresh tokens in Redis upon POST /api/auth/logout', async () => {
    const app = createApp();
    const { user, password } = await seedUser('user');

    const loginRes = await request(app).post('/api/auth/login').send({
      email: user.email,
      password,
    });
    const { token, refreshToken } = loginRes.body.data as {
      token: string;
      refreshToken: string;
    };

    const beforeLogout = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${token}`);
    expect(beforeLogout.status).toBe(200);

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`)
      .send({ refreshToken });

    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);

    // Access token is immediately rejected by authenticate middleware via Redis blacklist
    const afterLogoutProtected = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${token}`);
    expect(afterLogoutProtected.status).toBe(401);
    expect(afterLogoutProtected.body.error.code).toBe(
      ERRORS.TOKEN_REVOKED.errorCode
    );

    // Refresh token is also blacklisted in Redis
    const afterLogoutRefresh = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken });
    expect(afterLogoutRefresh.status).toBe(401);
    expect(afterLogoutRefresh.body.error.code).toBe(
      ERRORS.TOKEN_REVOKED.errorCode
    );
  });
});
