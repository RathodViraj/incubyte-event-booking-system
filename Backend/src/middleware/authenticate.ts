import { NextFunction, Request, Response } from 'express';
import { getDefaultTokenBlacklistService } from '../config/redis';
import { ERRORS } from '../errors';
import { ITokenService, JwtTokenService } from '../modules/auth/token.service';
import {
  ITokenBlacklistService,
  resolveTokenBlacklistKey,
} from '../modules/auth/tokenBlacklist.service';

export function extractBearerToken(authorizationHeader: string): string | null {
  const parts = authorizationHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    return null;
  }
  return parts[1];
}

export function createAuthenticateMiddleware(
  tokenService: ITokenService = new JwtTokenService(),
  tokenBlacklistService?: ITokenBlacklistService
) {
  return (
    req: Request,
    _res: Response,
    next: NextFunction
  ): Promise<void> | void => {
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
      if (!tokenBlacklistService) {
        req.user = {
          id: payload.sub,
          email: payload.email,
          role: payload.role,
        };
        next();
        return;
      }

      const blacklistKey = resolveTokenBlacklistKey(token, payload);
      return tokenBlacklistService
        .isTokenBlacklisted(blacklistKey)
        .then((isBlacklisted) => {
          if (isBlacklisted) {
            next(ERRORS.TOKEN_REVOKED);
            return;
          }
          req.user = {
            id: payload.sub,
            email: payload.email,
            role: payload.role,
          };
          next();
        })
        .catch((err) => {
          next(err);
        });
    } catch (error) {
      next(error);
    }
  };
}

export const authenticate = createAuthenticateMiddleware(
  new JwtTokenService(),
  getDefaultTokenBlacklistService()
);
