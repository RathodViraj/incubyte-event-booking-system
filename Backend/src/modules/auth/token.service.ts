import crypto from 'crypto';
import jwt, {
  JsonWebTokenError,
  SignOptions,
  TokenExpiredError,
} from 'jsonwebtoken';
import { ERRORS } from '../../errors';
import { UserRole } from '../users/user.types';

export type JwtTokenKind = 'access' | 'refresh';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  jti?: string;
  exp?: number;
  tokenType?: JwtTokenKind;
}

export interface ITokenService {
  sign(payload: AuthTokenPayload): string;
  signRefreshToken(payload: AuthTokenPayload): string;
  verify(token: string): AuthTokenPayload;
  verifyRefreshToken(token: string): AuthTokenPayload;
}

function isValidRole(value: unknown): value is UserRole {
  return value === 'user' || value === 'admin' || value === 'event_staff';
}

export class JwtTokenService implements ITokenService {
  constructor(
    private readonly secret?: string,
    private readonly expiresIn?: string,
    private readonly refreshExpiresIn?: string,
    private readonly refreshSecret?: string
  ) {}

  private getAccessSecret(): string {
    const resolvedSecret = (this.secret ?? process.env.JWT_SECRET ?? '').trim();
    if (!resolvedSecret) {
      throw ERRORS.JWT_SECRET_NOT_CONFIGURED;
    }
    return resolvedSecret;
  }

  private getRefreshSecret(): string {
    const resolvedSecret = (
      this.refreshSecret ??
      process.env.JWT_REFRESH_SECRET ??
      this.secret ??
      process.env.JWT_SECRET ??
      ''
    ).trim();
    if (!resolvedSecret) {
      throw ERRORS.JWT_SECRET_NOT_CONFIGURED;
    }
    return resolvedSecret;
  }

  private getAccessExpiresIn(): SignOptions['expiresIn'] {
    const resolved = (
      this.expiresIn ??
      process.env.JWT_EXPIRES_IN ??
      '1d'
    ).trim();
    return (resolved || '1d') as SignOptions['expiresIn'];
  }

  private getRefreshExpiresIn(): SignOptions['expiresIn'] {
    const resolved = (
      this.refreshExpiresIn ??
      process.env.JWT_REFRESH_EXPIRES_IN ??
      '7d'
    ).trim();
    return (resolved || '7d') as SignOptions['expiresIn'];
  }

  sign(payload: AuthTokenPayload): string {
    const secret = this.getAccessSecret();
    return jwt.sign(
      {
        email: payload.email,
        role: payload.role,
        type: 'access',
      },
      secret,
      {
        subject: payload.sub,
        jwtid: crypto.randomUUID(),
        expiresIn: this.getAccessExpiresIn(),
      }
    );
  }

  signRefreshToken(payload: AuthTokenPayload): string {
    const secret = this.getRefreshSecret();
    return jwt.sign(
      {
        email: payload.email,
        role: payload.role,
        type: 'refresh',
      },
      secret,
      {
        subject: payload.sub,
        jwtid: crypto.randomUUID(),
        expiresIn: this.getRefreshExpiresIn(),
      }
    );
  }

  verify(token: string): AuthTokenPayload {
    const secret = this.getAccessSecret();

    try {
      const decoded = jwt.verify(token, secret);
      if (
        typeof decoded !== 'object' ||
        decoded === null ||
        typeof decoded.sub !== 'string' ||
        typeof decoded.email !== 'string' ||
        !isValidRole(decoded.role) ||
        (decoded.type !== undefined && decoded.type !== 'access')
      ) {
        throw ERRORS.INVALID_AUTH_TOKEN;
      }

      return {
        sub: decoded.sub,
        email: decoded.email,
        role: decoded.role,
        jti: typeof decoded.jti === 'string' ? decoded.jti : undefined,
        exp: typeof decoded.exp === 'number' ? decoded.exp : undefined,
        tokenType: decoded.type === 'access' ? 'access' : undefined,
      };
    } catch (error) {
      if (error instanceof TokenExpiredError) {
        throw ERRORS.TOKEN_EXPIRED;
      }
      if (error instanceof JsonWebTokenError) {
        throw ERRORS.INVALID_AUTH_TOKEN;
      }
      throw error;
    }
  }

  verifyRefreshToken(token: string): AuthTokenPayload {
    const secret = this.getRefreshSecret();

    try {
      const decoded = jwt.verify(token, secret);
      if (
        typeof decoded !== 'object' ||
        decoded === null ||
        typeof decoded.sub !== 'string' ||
        typeof decoded.email !== 'string' ||
        !isValidRole(decoded.role) ||
        decoded.type !== 'refresh'
      ) {
        throw ERRORS.INVALID_REFRESH_TOKEN;
      }

      return {
        sub: decoded.sub,
        email: decoded.email,
        role: decoded.role,
        jti: typeof decoded.jti === 'string' ? decoded.jti : undefined,
        exp: typeof decoded.exp === 'number' ? decoded.exp : undefined,
        tokenType: 'refresh',
      };
    } catch (error) {
      if (error instanceof TokenExpiredError) {
        throw ERRORS.TOKEN_EXPIRED;
      }
      if (error instanceof JsonWebTokenError) {
        throw ERRORS.INVALID_REFRESH_TOKEN;
      }
      throw error;
    }
  }
}
