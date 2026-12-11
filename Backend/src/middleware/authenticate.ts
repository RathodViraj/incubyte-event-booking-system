import { NextFunction, Request, Response } from 'express';
import { ERRORS } from '../errors';
import { ITokenService, JwtTokenService } from '../modules/auth/token.service';

function extractBearerToken(authorizationHeader: string): string | null {
  const parts = authorizationHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    return null;
  }
  return parts[1];
}

export function createAuthenticateMiddleware(
  tokenService: ITokenService = new JwtTokenService()
) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.trim()) {
      next(ERRORS.NO_TOKEN_PROVIDED);
      return;
    }

    const token = extractBearerToken(authHeader);
    if (!token) {
      next(ERRORS.INVALID_AUTH_TOKEN);
      return;
    }

    try {
      const payload = tokenService.verify(token);
      req.user = {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
      };
      next();
    } catch (error) {
      next(error);
    }
  };
}

export const authenticate = createAuthenticateMiddleware();
