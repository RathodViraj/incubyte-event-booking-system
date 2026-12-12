import jwt, {
  JsonWebTokenError,
  SignOptions,
  TokenExpiredError,
} from 'jsonwebtoken';
import { ERRORS } from '../../errors';
import { UserRole } from '../users/user.types';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export interface ITokenService {
  sign(payload: AuthTokenPayload): string;
  verify(token: string): AuthTokenPayload;
}

function isValidRole(value: unknown): value is UserRole {
  return value === 'user' || value === 'admin' || value === 'event_staff';
}

export class JwtTokenService implements ITokenService {
  constructor(
    private readonly secret?: string,
    private readonly expiresIn?: string
  ) {}

  private getSecret(): string {
    const resolvedSecret = (this.secret ?? process.env.JWT_SECRET ?? '').trim();
    if (!resolvedSecret) {
      throw ERRORS.JWT_SECRET_NOT_CONFIGURED;
    }
    return resolvedSecret;
  }

  private getExpiresIn(): SignOptions['expiresIn'] {
    const resolved = (
      this.expiresIn ??
      process.env.JWT_EXPIRES_IN ??
      '1d'
    ).trim();
    return (resolved || '1d') as SignOptions['expiresIn'];
  }

  sign(payload: AuthTokenPayload): string {
    const secret = this.getSecret();
    return jwt.sign(
      {
        email: payload.email,
        role: payload.role,
      },
      secret,
      {
        subject: payload.sub,
        expiresIn: this.getExpiresIn(),
      }
    );
  }

  verify(token: string): AuthTokenPayload {
    const secret = this.getSecret();

    try {
      const decoded = jwt.verify(token, secret);
      if (
        typeof decoded !== 'object' ||
        decoded === null ||
        typeof decoded.sub !== 'string' ||
        typeof decoded.email !== 'string' ||
        !isValidRole(decoded.role)
      ) {
        throw ERRORS.INVALID_AUTH_TOKEN;
      }

      return {
        sub: decoded.sub,
        email: decoded.email,
        role: decoded.role,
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
}
