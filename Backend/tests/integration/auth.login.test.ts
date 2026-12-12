import 'dotenv/config';
import bcrypt from 'bcrypt';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import prisma from '../../src/config/database';
import { ERRORS } from '../../src/errors';
import { authenticate } from '../../src/middleware/authenticate';
import { authorize } from '../../src/middleware/authorize';

jest.setTimeout(60000);

describe('POST /api/auth/login & protected auth middleware (integration)', () => {
  const testSecret =
    process.env.JWT_SECRET || 'integration-test-jwt-secret-32-chars';
  const createdEmails: string[] = [];

  const uniqueEmail = (prefix: string) =>
    `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

  function buildAuthTestApp() {
    const protectedRouter = express.Router();

    protectedRouter.get('/user-only', authenticate, (req, res) => {
      res.status(200).json({
        success: true,
        data: { user: req.user },
      });
    });

    protectedRouter.get(
      '/admin-only',
      authenticate,
      authorize('admin'),
      (req, res) => {
        res.status(200).json({
          success: true,
          data: { admin: req.user },
        });
      }
    );

    return createApp({
      mountRoutes: (app) => {
        app.use('/api/_auth-test', protectedRouter);
      },
    });
  }

  async function seedUser(
    role: 'user' | 'admin' | 'event_staff',
    password = 'Password123!'
  ) {
    const email = uniqueEmail(`login-${role}`);
    createdEmails.push(email);
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name: `Test ${role}`,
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
  });

  describe('POST /api/auth/login', () => {
    it('logs in with valid credentials (case-insensitive email), returns JWT and SafeUser without passwordHash', async () => {
      const app = buildAuthTestApp();
      const { user, password } = await seedUser('user');

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: `  ${user.email.toUpperCase()}  `,
          password,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(typeof res.body.data.token).toBe('string');
      expect(res.body.data.user).toEqual({
        id: user.id,
        name: user.name,
        email: user.email,
        role: 'user',
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      });
      expect(res.body.data.user.passwordHash).toBeUndefined();

      const decoded = jwt.verify(res.body.data.token, testSecret) as {
        sub: string;
        email: string;
        role: string;
      };
      expect(decoded.sub).toBe(user.id);
      expect(decoded.email).toBe(user.email);
      expect(decoded.role).toBe('user');
    });

    it('rejects incorrect password with 401 INVALID_CREDENTIALS', async () => {
      const app = buildAuthTestApp();
      const { user } = await seedUser('user');

      const res = await request(app).post('/api/auth/login').send({
        email: user.email,
        password: 'WrongPassword123!',
      });

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        success: false,
        error: {
          code: ERRORS.INVALID_CREDENTIALS.errorCode,
          message: ERRORS.INVALID_CREDENTIALS.message,
        },
      });
    });

    it('rejects unknown email with 401 INVALID_CREDENTIALS', async () => {
      const app = buildAuthTestApp();

      const res = await request(app).post('/api/auth/login').send({
        email: 'nobody-here@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        success: false,
        error: {
          code: ERRORS.INVALID_CREDENTIALS.errorCode,
          message: ERRORS.INVALID_CREDENTIALS.message,
        },
      });
    });

    it('rejects missing fields, invalid email, and malformed JSON body', async () => {
      const app = buildAuthTestApp();

      const missingRes = await request(app).post('/api/auth/login').send({});
      expect(missingRes.status).toBe(422);
      expect(missingRes.body.error.code).toBe(
        ERRORS.VALIDATION_ERROR.errorCode
      );

      const invalidEmailRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'not-an-email', password: 'Password123!' });
      expect(invalidEmailRes.status).toBe(422);
      expect(invalidEmailRes.body.error.code).toBe(
        ERRORS.VALIDATION_ERROR.errorCode
      );

      const malformedRes = await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{"email": ');
      expect(malformedRes.status).toBe(400);
      expect(malformedRes.body.error.code).toBe(
        ERRORS.INVALID_REQUEST_BODY.errorCode
      );
    });

    it('rejects admin accounts on standard user login endpoint with 403 FORBIDDEN', async () => {
      const app = buildAuthTestApp();
      const { user, password } = await seedUser('admin');

      const res = await request(app).post('/api/auth/login').send({
        email: user.email,
        password,
      });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe(ERRORS.FORBIDDEN.errorCode);
    });
  });

  describe('POST /api/auth/admin/login', () => {
    it('logs in an admin user and returns JWT with admin role', async () => {
      const app = buildAuthTestApp();
      const { user, password } = await seedUser('admin');

      const res = await request(app)
        .post('/api/auth/admin/login')
        .send({
          email: `  ${user.email.toUpperCase()}  `,
          password,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('admin');

      const decoded = jwt.verify(res.body.data.token, testSecret) as {
        sub: string;
        role: string;
      };
      expect(decoded.sub).toBe(user.id);
      expect(decoded.role).toBe('admin');
    });

    it('rejects standard user accounts on admin login endpoint with 403 ADMIN_ONLY_ROUTE', async () => {
      const app = buildAuthTestApp();
      const { user, password } = await seedUser('user');

      const res = await request(app).post('/api/auth/admin/login').send({
        email: user.email,
        password,
      });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe(ERRORS.ADMIN_ONLY_ROUTE.errorCode);
    });

    it('rejects invalid credentials on admin login with 401 INVALID_CREDENTIALS', async () => {
      const app = buildAuthTestApp();
      const { user } = await seedUser('admin');

      const res = await request(app).post('/api/auth/admin/login').send({
        email: user.email,
        password: 'WrongPassword123!',
      });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe(ERRORS.INVALID_CREDENTIALS.errorCode);
    });
  });

  describe('POST /api/auth/staff/login', () => {
    it('logs in an event_staff user and returns JWT with event_staff role', async () => {
      const app = buildAuthTestApp();
      const { user, password } = await seedUser('event_staff');

      const res = await request(app)
        .post('/api/auth/staff/login')
        .send({
          email: `  ${user.email.toUpperCase()}  `,
          password,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('event_staff');

      const decoded = jwt.verify(res.body.data.token, testSecret) as {
        sub: string;
        role: string;
      };
      expect(decoded.sub).toBe(user.id);
      expect(decoded.role).toBe('event_staff');
    });

    it('rejects standard user and admin accounts on staff login endpoint with 403 STAFF_ONLY_ROUTE', async () => {
      const app = buildAuthTestApp();
      const regular = await seedUser('user');
      const admin = await seedUser('admin');

      for (const account of [regular, admin]) {
        const res = await request(app).post('/api/auth/staff/login').send({
          email: account.user.email,
          password: account.password,
        });

        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe(ERRORS.STAFF_ONLY_ROUTE.errorCode);
      }
    });

    it('rejects event_staff accounts on standard user and admin login endpoints', async () => {
      const app = buildAuthTestApp();
      const { user, password } = await seedUser('event_staff');

      const userLoginRes = await request(app).post('/api/auth/login').send({
        email: user.email,
        password,
      });
      expect(userLoginRes.status).toBe(403);
      expect(userLoginRes.body.error.code).toBe(ERRORS.FORBIDDEN.errorCode);

      const adminLoginRes = await request(app)
        .post('/api/auth/admin/login')
        .send({
          email: user.email,
          password,
        });
      expect(adminLoginRes.status).toBe(403);
      expect(adminLoginRes.body.error.code).toBe(
        ERRORS.ADMIN_ONLY_ROUTE.errorCode
      );
    });
  });

  describe('Protected route authentication & role-based authorization', () => {
    it('rejects missing, malformed, invalid, and expired tokens', async () => {
      const app = buildAuthTestApp();

      const missingRes = await request(app).get('/api/_auth-test/user-only');
      expect(missingRes.status).toBe(401);
      expect(missingRes.body.error.code).toBe(
        ERRORS.NO_TOKEN_PROVIDED.errorCode
      );

      const malformedRes = await request(app)
        .get('/api/_auth-test/user-only')
        .set('Authorization', 'Basic dXNlcjpwYXNz');
      expect(malformedRes.status).toBe(401);
      expect(malformedRes.body.error.code).toBe(
        ERRORS.INVALID_AUTH_TOKEN.errorCode
      );

      const invalidRes = await request(app)
        .get('/api/_auth-test/user-only')
        .set('Authorization', 'Bearer tampered.jwt.token');
      expect(invalidRes.status).toBe(401);
      expect(invalidRes.body.error.code).toBe(
        ERRORS.INVALID_AUTH_TOKEN.errorCode
      );

      const expiredToken = jwt.sign(
        { sub: 'u1', email: 'expired@example.com', role: 'user' },
        testSecret,
        { expiresIn: -10 }
      );
      const expiredRes = await request(app)
        .get('/api/_auth-test/user-only')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expiredRes.status).toBe(401);
      expect(expiredRes.body.error.code).toBe(ERRORS.TOKEN_EXPIRED.errorCode);
    });

    it('allows standard user on protected route but rejects access to admin-only route', async () => {
      const app = buildAuthTestApp();
      const { user, password } = await seedUser('user');

      const loginRes = await request(app).post('/api/auth/login').send({
        email: user.email,
        password,
      });
      const token = loginRes.body.data.token as string;

      const userRouteRes = await request(app)
        .get('/api/_auth-test/user-only')
        .set('Authorization', `Bearer ${token}`);
      expect(userRouteRes.status).toBe(200);
      expect(userRouteRes.body.data.user).toEqual({
        id: user.id,
        email: user.email,
        role: 'user',
      });

      const adminRouteRes = await request(app)
        .get('/api/_auth-test/admin-only')
        .set('Authorization', `Bearer ${token}`);
      expect(adminRouteRes.status).toBe(403);
      expect(adminRouteRes.body.error.code).toBe(
        ERRORS.ADMIN_ONLY_ROUTE.errorCode
      );
    });

    it('allows admin user on admin-only route', async () => {
      const app = buildAuthTestApp();
      const { user, password } = await seedUser('admin');

      const loginRes = await request(app).post('/api/auth/admin/login').send({
        email: user.email,
        password,
      });
      const token = loginRes.body.data.token as string;

      const adminRouteRes = await request(app)
        .get('/api/_auth-test/admin-only')
        .set('Authorization', `Bearer ${token}`);
      expect(adminRouteRes.status).toBe(200);
      expect(adminRouteRes.body.data.admin).toEqual({
        id: user.id,
        email: user.email,
        role: 'admin',
      });
    });
  });
});
