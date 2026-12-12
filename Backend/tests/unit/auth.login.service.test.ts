import { ERRORS } from '../../src/errors';
import { AuthService } from '../../src/modules/auth/auth.service';
import { IPasswordHasher } from '../../src/modules/auth/password.hasher';
import {
  ITokenService,
  JwtTokenService,
} from '../../src/modules/auth/token.service';
import { IUserRepository } from '../../src/modules/users/user.repository';
import { UserEntity } from '../../src/modules/users/user.types';

describe('AuthService.login & JwtTokenService (unit)', () => {
  let mockUserRepository: jest.Mocked<IUserRepository>;
  let mockPasswordHasher: jest.Mocked<IPasswordHasher>;
  let mockTokenService: jest.Mocked<ITokenService>;
  let authService: AuthService;

  const baseDate = new Date('2026-12-11T00:00:00.000Z');
  const existingUser: UserEntity = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Alice',
    email: 'alice@example.com',
    passwordHash: '$2b$10$hashedvalue',
    role: 'user',
    createdAt: baseDate,
    updatedAt: baseDate,
  };

  beforeEach(() => {
    mockUserRepository = {
      findByEmail: jest.fn(),
      create: jest.fn(),
    };
    mockPasswordHasher = {
      hash: jest.fn(),
      compare: jest.fn(),
    };
    mockTokenService = {
      sign: jest.fn(),
      verify: jest.fn(),
    };
    authService = new AuthService(
      mockUserRepository,
      mockPasswordHasher,
      mockTokenService
    );
  });

  it('verifies credentials, issues a JWT, and returns SafeUser without passwordHash', async () => {
    mockUserRepository.findByEmail.mockResolvedValue(existingUser);
    mockPasswordHasher.compare.mockResolvedValue(true);
    mockTokenService.sign.mockReturnValue('signed-jwt-token');

    const result = await authService.login({
      email: '  ALICE@Example.com ',
      password: 'Password123!',
    });

    expect(mockUserRepository.findByEmail).toHaveBeenCalledWith(
      'alice@example.com'
    );
    expect(mockPasswordHasher.compare).toHaveBeenCalledWith(
      'Password123!',
      '$2b$10$hashedvalue'
    );
    expect(mockTokenService.sign).toHaveBeenCalledWith({
      sub: existingUser.id,
      email: existingUser.email,
      role: existingUser.role,
    });
    expect(result).toEqual({
      user: {
        id: existingUser.id,
        name: existingUser.name,
        email: existingUser.email,
        role: existingUser.role,
        createdAt: baseDate,
        updatedAt: baseDate,
      },
      token: 'signed-jwt-token',
    });
    expect('passwordHash' in result.user).toBe(false);
  });

  it('throws INVALID_CREDENTIALS when email is unknown', async () => {
    mockUserRepository.findByEmail.mockResolvedValue(null);

    await expect(
      authService.login({
        email: 'unknown@example.com',
        password: 'Password123!',
      })
    ).rejects.toBe(ERRORS.INVALID_CREDENTIALS);

    expect(mockPasswordHasher.compare).not.toHaveBeenCalled();
    expect(mockTokenService.sign).not.toHaveBeenCalled();
  });

  it('throws INVALID_CREDENTIALS when password does not match', async () => {
    mockUserRepository.findByEmail.mockResolvedValue(existingUser);
    mockPasswordHasher.compare.mockResolvedValue(false);

    await expect(
      authService.login({
        email: 'alice@example.com',
        password: 'WrongPassword!',
      })
    ).rejects.toBe(ERRORS.INVALID_CREDENTIALS);

    expect(mockTokenService.sign).not.toHaveBeenCalled();
  });

  it('enforces role matching for separate user and admin login portals', async () => {
    const adminUser: UserEntity = {
      ...existingUser,
      id: '22222222-2222-4222-8222-222222222222',
      email: 'admin@example.com',
      role: 'admin',
    };

    mockUserRepository.findByEmail.mockResolvedValue(adminUser);
    mockPasswordHasher.compare.mockResolvedValue(true);

    await expect(
      authService.login(
        { email: 'admin@example.com', password: 'Password123!' },
        'user'
      )
    ).rejects.toBe(ERRORS.FORBIDDEN);

    mockUserRepository.findByEmail.mockResolvedValue(existingUser);
    await expect(
      authService.login(
        { email: 'alice@example.com', password: 'Password123!' },
        'admin'
      )
    ).rejects.toBe(ERRORS.ADMIN_ONLY_ROUTE);

    mockUserRepository.findByEmail.mockResolvedValue(adminUser);
    mockTokenService.sign.mockReturnValue('admin-jwt-token');
    const adminResult = await authService.login(
      { email: 'admin@example.com', password: 'Password123!' },
      'admin'
    );
    expect(adminResult.token).toBe('admin-jwt-token');
    expect(adminResult.user.role).toBe('admin');
  });

  it('enforces role matching for event_staff login portal', async () => {
    const staffUser: UserEntity = {
      ...existingUser,
      id: '33333333-3333-4333-8333-333333333333',
      email: 'staff@example.com',
      role: 'event_staff',
    };

    mockUserRepository.findByEmail.mockResolvedValue(staffUser);
    mockPasswordHasher.compare.mockResolvedValue(true);

    await expect(
      authService.login(
        { email: 'staff@example.com', password: 'Password123!' },
        'user'
      )
    ).rejects.toBe(ERRORS.FORBIDDEN);

    await expect(
      authService.login(
        { email: 'staff@example.com', password: 'Password123!' },
        'admin'
      )
    ).rejects.toBe(ERRORS.ADMIN_ONLY_ROUTE);

    mockUserRepository.findByEmail.mockResolvedValue(existingUser);
    await expect(
      authService.login(
        { email: 'alice@example.com', password: 'Password123!' },
        'event_staff'
      )
    ).rejects.toBe(ERRORS.STAFF_ONLY_ROUTE);

    mockUserRepository.findByEmail.mockResolvedValue(staffUser);
    mockTokenService.sign.mockReturnValue('staff-jwt-token');
    const staffResult = await authService.login(
      { email: 'staff@example.com', password: 'Password123!' },
      'event_staff'
    );
    expect(staffResult.token).toBe('staff-jwt-token');
    expect(staffResult.user.role).toBe('event_staff');
  });

  describe('JwtTokenService', () => {
    const secret = 'test-secret-key-at-least-32-chars-long';

    it('signs and verifies a JWT payload', () => {
      const tokenService = new JwtTokenService(secret, '1h');
      const token = tokenService.sign({
        sub: existingUser.id,
        email: existingUser.email,
        role: 'admin',
      });

      const decoded = tokenService.verify(token);
      expect(decoded).toEqual({
        sub: existingUser.id,
        email: existingUser.email,
        role: 'admin',
      });
    });

    it('throws JWT_SECRET_NOT_CONFIGURED when secret is missing', () => {
      const tokenService = new JwtTokenService('', '1h');

      expect(() =>
        tokenService.sign({
          sub: existingUser.id,
          email: existingUser.email,
          role: 'user',
        })
      ).toThrow(ERRORS.JWT_SECRET_NOT_CONFIGURED);

      expect(() => tokenService.verify('some.jwt.token')).toThrow(
        ERRORS.JWT_SECRET_NOT_CONFIGURED
      );
    });

    it('throws INVALID_AUTH_TOKEN for tampered or malformed tokens', () => {
      const tokenService = new JwtTokenService(secret, '1h');

      expect(() => tokenService.verify('not-a-valid-jwt')).toThrow(
        ERRORS.INVALID_AUTH_TOKEN
      );

      const otherService = new JwtTokenService('different-secret-key', '1h');
      const foreignToken = otherService.sign({
        sub: existingUser.id,
        email: existingUser.email,
        role: 'user',
      });

      expect(() => tokenService.verify(foreignToken)).toThrow(
        ERRORS.INVALID_AUTH_TOKEN
      );
    });

    it('throws TOKEN_EXPIRED for expired tokens', async () => {
      const tokenService = new JwtTokenService(secret, '1ms');
      const token = tokenService.sign({
        sub: existingUser.id,
        email: existingUser.email,
        role: 'user',
      });

      await new Promise((resolve) => setTimeout(resolve, 25));

      expect(() => tokenService.verify(token)).toThrow(ERRORS.TOKEN_EXPIRED);
    });
  });
});
