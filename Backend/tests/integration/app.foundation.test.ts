import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { createApp } from '../../src/app';
import { ERRORS } from '../../src/errors';
import { validateRequest } from '../../src/middleware/validateRequest';

describe('Shared backend foundation (routing, validation, CORS, and error handling)', () => {
  function buildTestApp() {
    const testRouter = express.Router();

    const sampleBodySchema = z.object({
      name: z.string().trim().min(1, 'Name is required'),
      tickets: z.number().int().positive(),
    });

    const sampleQuerySchema = z.object({
      page: z.coerce.number().int().positive().default(1),
    });

    const sampleParamsSchema = z.object({
      id: z.string().uuid('Invalid event ID'),
    });

    testRouter.post(
      '/validated',
      validateRequest({ body: sampleBodySchema, query: sampleQuerySchema }),
      (req, res) => {
        res.status(200).json({
          success: true,
          body: req.body,
          query: res.locals.validatedQuery,
        });
      }
    );

    testRouter.get(
      '/items/:id',
      validateRequest({ params: sampleParamsSchema }),
      (_req, res) => {
        res.status(200).json({
          success: true,
          params: res.locals.validatedParams,
        });
      }
    );

    testRouter.get('/known-error', (_req, _res, next) => {
      next(ERRORS.FORBIDDEN);
    });

    testRouter.get('/unexpected-error', () => {
      throw new Error('Sensitive internal DB password leaked here');
    });

    return createApp({
      corsOrigin: 'http://localhost:5173',
      mountRoutes: (app) => {
        app.use('/api/_test', testRouter);
      },
    });
  }

  it('includes CORS headers for the configured frontend origin', async () => {
    const app = buildTestApp();
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');

    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173'
    );
  });

  it('returns consistent 404 ROUTE_NOT_FOUND error shape for unknown routes', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: ERRORS.ROUTE_NOT_FOUND.errorCode,
        message: ERRORS.ROUTE_NOT_FOUND.message,
      },
    });
  });

  it('returns 400 INVALID_REQUEST_BODY for malformed JSON payloads', async () => {
    const app = buildTestApp();
    const res = await request(app)
      .post('/api/_test/validated')
      .set('Content-Type', 'application/json')
      .send('{"invalidJson": ');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: ERRORS.INVALID_REQUEST_BODY.errorCode,
        message: ERRORS.INVALID_REQUEST_BODY.message,
      },
    });
  });

  it('validates body and query with Zod and returns VALIDATION_ERROR details on invalid input', async () => {
    const app = buildTestApp();

    const invalidRes = await request(app)
      .post('/api/_test/validated?page=0')
      .send({ name: '   ', tickets: -1 });

    expect(invalidRes.status).toBe(422);
    expect(invalidRes.body.success).toBe(false);
    expect(invalidRes.body.error.code).toBe(ERRORS.VALIDATION_ERROR.errorCode);
    expect(invalidRes.body.error.message).toBe(ERRORS.VALIDATION_ERROR.message);
    expect(Array.isArray(invalidRes.body.error.details)).toBe(true);
    expect(invalidRes.body.error.details.length).toBeGreaterThanOrEqual(2);

    const validRes = await request(app)
      .post('/api/_test/validated?page=2')
      .send({ name: '  Alice  ', tickets: 3 });

    expect(validRes.status).toBe(200);
    expect(validRes.body).toEqual({
      success: true,
      body: { name: 'Alice', tickets: 3 },
      query: { page: 2 },
    });
  });

  it('validates route params with Zod', async () => {
    const app = buildTestApp();

    const invalidRes = await request(app).get('/api/_test/items/not-a-uuid');
    expect(invalidRes.status).toBe(422);
    expect(invalidRes.body.error.code).toBe(ERRORS.VALIDATION_ERROR.errorCode);
    expect(invalidRes.body.error.details[0].location).toBe('params');

    const uuid = '11111111-1111-4111-8111-111111111111';
    const validRes = await request(app).get(`/api/_test/items/${uuid}`);
    expect(validRes.status).toBe(200);
    expect(validRes.body).toEqual({
      success: true,
      params: { id: uuid },
    });
  });

  it('handles known RequestError instances consistently', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/api/_test/known-error');

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: ERRORS.FORBIDDEN.errorCode,
        message: ERRORS.FORBIDDEN.message,
      },
    });
  });

  it('masks unexpected errors as UNHANDLED_ERROR without leaking internal details or stack traces', async () => {
    const consoleSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    const app = buildTestApp();
    const res = await request(app).get('/api/_test/unexpected-error');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: ERRORS.UNHANDLED_ERROR.errorCode,
        message: ERRORS.UNHANDLED_ERROR.message,
      },
    });
    expect(JSON.stringify(res.body)).not.toContain('Sensitive internal');

    consoleSpy.mockRestore();
  });
});
