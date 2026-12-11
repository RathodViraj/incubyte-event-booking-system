import 'dotenv/config';
import bcrypt from 'bcrypt';
import request from 'supertest';
import prisma from '../../src/config/database';
import app from '../../src/app';
import { ERRORS } from '../../src/errors';

jest.setTimeout(60000);

describe('POST /api/auth/register (integration)', () => {
  const createdEmails: string[] = [];

  const uniqueEmail = (prefix: string) =>
    `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

  beforeAll(async () => {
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

  it('registers a new user, hashes password with bcrypt, normalizes email, and omits passwordHash', async () => {
    const rawEmail = `  ${uniqueEmail('Alice.Reg').toUpperCase()}  `;
    const normalizedEmail = rawEmail.trim().toLowerCase();
    createdEmails.push(normalizedEmail);

    const res = await request(app).post('/api/auth/register').send({
      name: '  Alice Developer  ',
      email: rawEmail,
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toEqual({
      id: expect.any(String),
      name: 'Alice Developer',
      email: normalizedEmail,
      role: 'user',
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.password).toBeUndefined();

    const storedUser = await prisma.user.findFirst({
      where: { email: normalizedEmail },
    });
    expect(storedUser).not.toBeNull();
    expect(storedUser?.passwordHash).not.toBe('Password123!');
    expect(await bcrypt.compare('Password123!', storedUser!.passwordHash)).toBe(
      true
    );
  });

  it('rejects duplicate email registration case-insensitively with EMAIL_ALREADY_EXISTS', async () => {
    const email = uniqueEmail('dup-reg');
    createdEmails.push(email);

    const firstRes = await request(app).post('/api/auth/register').send({
      name: 'First User',
      email,
      password: 'Password123!',
    });
    expect(firstRes.status).toBe(201);

    const duplicateRes = await request(app).post('/api/auth/register').send({
      name: 'Second User',
      email: email.toUpperCase(),
      password: 'Password123!',
    });

    expect(duplicateRes.status).toBe(409);
    expect(duplicateRes.body).toEqual({
      success: false,
      error: {
        code: ERRORS.EMAIL_ALREADY_EXISTS.errorCode,
        message: ERRORS.EMAIL_ALREADY_EXISTS.message,
      },
    });
  });

  it('prevents public registration from self-assigning the admin role', async () => {
    const email = uniqueEmail('role-check');
    createdEmails.push(email);

    const res = await request(app).post('/api/auth/register').send({
      name: 'Attempted Admin',
      email,
      password: 'Password123!',
      role: 'admin',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('user');

    const storedUser = await prisma.user.findFirst({ where: { email } });
    expect(storedUser?.role).toBe('user');
  });

  it('rejects missing required fields, invalid email, and short password with VALIDATION_ERROR', async () => {
    const missingFieldsRes = await request(app)
      .post('/api/auth/register')
      .send({});

    expect(missingFieldsRes.status).toBe(422);
    expect(missingFieldsRes.body.success).toBe(false);
    expect(missingFieldsRes.body.error.code).toBe(
      ERRORS.VALIDATION_ERROR.errorCode
    );
    expect(Array.isArray(missingFieldsRes.body.error.details)).toBe(true);

    const invalidEmailRes = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'not-an-email',
      password: 'Password123!',
    });

    expect(invalidEmailRes.status).toBe(422);
    expect(invalidEmailRes.body.error.code).toBe(
      ERRORS.VALIDATION_ERROR.errorCode
    );

    const weakPasswordRes = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'valid@example.com',
      password: 'short',
    });

    expect(weakPasswordRes.status).toBe(422);
    expect(weakPasswordRes.body.error.code).toBe(
      ERRORS.VALIDATION_ERROR.errorCode
    );
  });

  it('rejects malformed JSON payloads with INVALID_REQUEST_BODY', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"name": ');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: ERRORS.INVALID_REQUEST_BODY.errorCode,
        message: ERRORS.INVALID_REQUEST_BODY.message,
      },
    });
  });
});
