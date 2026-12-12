import { NextFunction, Request, Response } from 'express';
import { ERRORS } from '../../src/errors';
import { createAuthenticateMiddleware } from '../../src/middleware/authenticate';
import { authorize, requireStaff } from '../../src/middleware/authorize';
import { ITokenService } from '../../src/modules/auth/token.service';

describe('Authentication and Authorization middleware (unit)', () => {
  let mockTokenService: jest.Mocked<ITokenService>;
  let next: jest.MockedFunction<NextFunction>;
  let res: Response;

  beforeEach(() => {
    mockTokenService = {
      sign: jest.fn(),
      verify: jest.fn(),
    };
    next = jest.fn();
    res = {} as Response;
  });

  describe('authenticate middleware', () => {
    it('forwards NO_TOKEN_PROVIDED when Authorization header is missing', () => {
      const authenticate = createAuthenticateMiddleware(mockTokenService);
      const req = { headers: {} } as Request;

      authenticate(req, res, next);

      expect(next).toHaveBeenCalledWith(ERRORS.NO_TOKEN_PROVIDED);
      expect(mockTokenService.verify).not.toHaveBeenCalled();
    });

    it('forwards INVALID_AUTH_TOKEN when Authorization header is malformed', () => {
      const authenticate = createAuthenticateMiddleware(mockTokenService);

      for (const header of [
        'Basic abc123',
        'Bearer',
        'Bearer   ',
        'Bearer part1 part2',
        'token-only',
      ]) {
        next.mockClear();
        const req = { headers: { authorization: header } } as Request;
        authenticate(req, res, next);
        expect(next).toHaveBeenCalledWith(ERRORS.INVALID_AUTH_TOKEN);
      }
    });

    it('forwards TOKEN_EXPIRED when token verification throws TOKEN_EXPIRED', () => {
      const authenticate = createAuthenticateMiddleware(mockTokenService);
      mockTokenService.verify.mockImplementation(() => {
        throw ERRORS.TOKEN_EXPIRED;
      });
      const req = {
        headers: { authorization: 'Bearer expired.jwt.token' },
      } as Request;

      authenticate(req, res, next);

      expect(next).toHaveBeenCalledWith(ERRORS.TOKEN_EXPIRED);
      expect(req.user).toBeUndefined();
    });

    it('attaches req.user and calls next() when token is valid', () => {
      const authenticate = createAuthenticateMiddleware(mockTokenService);
      mockTokenService.verify.mockReturnValue({
        sub: 'user-123',
        email: 'alice@example.com',
        role: 'admin',
      });
      const req = {
        headers: { authorization: 'Bearer valid.jwt.token' },
      } as Request;

      authenticate(req, res, next);

      expect(mockTokenService.verify).toHaveBeenCalledWith('valid.jwt.token');
      expect(req.user).toEqual({
        id: 'user-123',
        email: 'alice@example.com',
        role: 'admin',
      });
      expect(next).toHaveBeenCalledWith();
    });
  });

  describe('authorize middleware', () => {
    it('forwards UNAUTHORIZED when req.user is missing', () => {
      const middleware = authorize('user');
      const req = {} as Request;

      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith(ERRORS.UNAUTHORIZED);
    });

    it('forwards ADMIN_ONLY_ROUTE when a non-admin accesses an admin-only route', () => {
      const middleware = authorize('admin');
      const req = {
        user: { id: 'u1', email: 'user@example.com', role: 'user' },
      } as Request;

      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith(ERRORS.ADMIN_ONLY_ROUTE);
    });

    it('forwards FORBIDDEN when user role is not in role allowlist', () => {
      const middleware = authorize('user');
      const req = {
        user: { id: 'a1', email: 'admin@example.com', role: 'admin' },
      } as Request;

      middleware(req, res, next);
      expect(next).toHaveBeenCalledWith(ERRORS.FORBIDDEN);
    });

    it('calls next() when user has an allowed role', () => {
      const userAndAdminMiddleware = authorize('user', 'admin');
      const adminOnlyMiddleware = authorize('admin');

      userAndAdminMiddleware(
        {
          user: { id: 'u1', email: 'user@example.com', role: 'user' },
        } as Request,
        res,
        next
      );
      expect(next).toHaveBeenCalledWith();

      next.mockClear();
      adminOnlyMiddleware(
        {
          user: { id: 'a1', email: 'admin@example.com', role: 'admin' },
        } as Request,
        res,
        next
      );
      expect(next).toHaveBeenCalledWith();
    });

    it('enforces STAFF_ONLY_ROUTE on requireStaff for non-staff roles and allows event_staff', () => {
      requireStaff(
        {
          user: { id: 'u1', email: 'user@example.com', role: 'user' },
        } as Request,
        res,
        next
      );
      expect(next).toHaveBeenCalledWith(ERRORS.STAFF_ONLY_ROUTE);

      next.mockClear();
      requireStaff(
        {
          user: { id: 'a1', email: 'admin@example.com', role: 'admin' },
        } as Request,
        res,
        next
      );
      expect(next).toHaveBeenCalledWith(ERRORS.STAFF_ONLY_ROUTE);

      next.mockClear();
      requireStaff(
        {
          user: { id: 's1', email: 'staff@example.com', role: 'event_staff' },
        } as Request,
        res,
        next
      );
      expect(next).toHaveBeenCalledWith();
    });
  });
});
