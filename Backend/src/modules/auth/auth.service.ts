import { ERRORS } from '../../errors';
import { IUserRepository } from '../users/user.repository';
import { SafeUser, UserRole, toSafeUser } from '../users/user.types';
import { LoginInput, RegisterInput } from './auth.schema';
import { IPasswordHasher } from './password.hasher';
import { ITokenService } from './token.service';
import {
  InMemoryTokenBlacklistService,
  ITokenBlacklistService,
  resolveTokenBlacklistKey,
} from './tokenBlacklist.service';

export interface AuthLoginResult {
  user: SafeUser;
  token: string;
  refreshToken: string;
}

export class AuthService {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly tokenService: ITokenService,
    private readonly tokenBlacklistService: ITokenBlacklistService = new InMemoryTokenBlacklistService()
  ) {}

  async register(input: RegisterInput): Promise<SafeUser> {
    const normalizedName = input.name.trim();
    const normalizedEmail = input.email.trim().toLowerCase();

    const existingUser = await this.userRepository.findByEmail(normalizedEmail);
    if (existingUser) {
      throw ERRORS.EMAIL_ALREADY_EXISTS;
    }

    const passwordHash = await this.passwordHasher.hash(input.password);

    // Public registration must always assign the standard 'user' role.
    const createdUser = await this.userRepository.create({
      name: normalizedName,
      email: normalizedEmail,
      passwordHash,
      role: 'user',
    });

    return toSafeUser(createdUser);
  }

  async login(
    input: LoginInput,
    requiredRole?: UserRole
  ): Promise<AuthLoginResult> {
    const normalizedEmail = input.email.trim().toLowerCase();

    const user = await this.userRepository.findByEmail(normalizedEmail);
    if (!user) {
      throw ERRORS.INVALID_CREDENTIALS;
    }

    const isPasswordValid = await this.passwordHasher.compare(
      input.password,
      user.passwordHash
    );
    if (!isPasswordValid) {
      throw ERRORS.INVALID_CREDENTIALS;
    }

    if (requiredRole && user.role !== requiredRole) {
      if (requiredRole === 'admin') {
        throw ERRORS.ADMIN_ONLY_ROUTE;
      }
      if (requiredRole === 'event_staff') {
        throw ERRORS.STAFF_ONLY_ROUTE;
      }
      throw ERRORS.FORBIDDEN;
    }

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    return {
      user: toSafeUser(user),
      token: this.tokenService.sign(payload),
      refreshToken: this.tokenService.signRefreshToken(payload),
    };
  }

  async refresh(refreshToken: string): Promise<AuthLoginResult> {
    const payload = this.tokenService.verifyRefreshToken(refreshToken);
    const blacklistKey = resolveTokenBlacklistKey(refreshToken, payload);

    const isBlacklisted =
      await this.tokenBlacklistService.isTokenBlacklisted(blacklistKey);
    if (isBlacklisted) {
      throw ERRORS.TOKEN_REVOKED;
    }

    const user = await this.userRepository.findById(payload.sub);
    if (!user) {
      throw ERRORS.UNAUTHORIZED;
    }

    // Rotate refresh token: revoke the consumed token in Redis immediately.
    await this.tokenBlacklistService.blacklistToken(blacklistKey, payload.exp);

    const nextPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    return {
      user: toSafeUser(user),
      token: this.tokenService.sign(nextPayload),
      refreshToken: this.tokenService.signRefreshToken(nextPayload),
    };
  }

  async logout(accessToken: string, refreshToken?: string): Promise<void> {
    const accessPayload = this.tokenService.verify(accessToken);
    const accessKey = resolveTokenBlacklistKey(accessToken, accessPayload);
    await this.tokenBlacklistService.blacklistToken(
      accessKey,
      accessPayload.exp
    );

    if (refreshToken) {
      try {
        const refreshPayload =
          this.tokenService.verifyRefreshToken(refreshToken);
        const refreshKey = resolveTokenBlacklistKey(
          refreshToken,
          refreshPayload
        );
        await this.tokenBlacklistService.blacklistToken(
          refreshKey,
          refreshPayload.exp
        );
      } catch (error) {
        if (error !== ERRORS.TOKEN_EXPIRED) {
          throw error;
        }
      }
    }
  }
}
