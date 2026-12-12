import { ERRORS } from '../../src/errors';
import { AuthService } from '../../src/modules/auth/auth.service';
import { IPasswordHasher } from '../../src/modules/auth/password.hasher';
import { ITokenService } from '../../src/modules/auth/token.service';
import { IUserRepository } from '../../src/modules/users/user.repository';
import { UserEntity } from '../../src/modules/users/user.types';

describe('AuthService.register (unit)', () => {
  let mockUserRepository: jest.Mocked<IUserRepository>;
  let mockPasswordHasher: jest.Mocked<IPasswordHasher>;
  let mockTokenService: jest.Mocked<ITokenService>;
  let authService: AuthService;

  const baseDate = new Date('2026-12-11T00:00:00.000Z');

  beforeEach(() => {
    mockUserRepository = {
      findById: jest.fn(),
      findByEmail: jest.fn(),
      create: jest.fn(),
    };
    mockPasswordHasher = {
      hash: jest.fn(),
      compare: jest.fn(),
    };
    mockTokenService = {
      sign: jest.fn(),
      signRefreshToken: jest.fn(),
      verify: jest.fn(),
      verifyRefreshToken: jest.fn(),
    };
    authService = new AuthService(
      mockUserRepository,
      mockPasswordHasher,
      mockTokenService
    );
  });

  it('normalizes email, hashes password, forces role "user", and returns SafeUser without passwordHash', async () => {
    mockUserRepository.findByEmail.mockResolvedValue(null);
    mockPasswordHasher.hash.mockResolvedValue('$2b$10$hashedvalue');
    const createdEntity: UserEntity = {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Alice',
      email: 'alice@example.com',
      passwordHash: '$2b$10$hashedvalue',
      role: 'user',
      createdAt: baseDate,
      updatedAt: baseDate,
    };
    mockUserRepository.create.mockResolvedValue(createdEntity);

    const result = await authService.register({
      name: '  Alice  ',
      email: '  ALICE@Example.COM ',
      password: 'Password123!',
    });

    expect(mockUserRepository.findByEmail).toHaveBeenCalledWith(
      'alice@example.com'
    );
    expect(mockPasswordHasher.hash).toHaveBeenCalledWith('Password123!');
    expect(mockUserRepository.create).toHaveBeenCalledWith({
      name: 'Alice',
      email: 'alice@example.com',
      passwordHash: '$2b$10$hashedvalue',
      role: 'user',
    });
    expect(result).toEqual({
      id: createdEntity.id,
      name: 'Alice',
      email: 'alice@example.com',
      role: 'user',
      createdAt: baseDate,
      updatedAt: baseDate,
    });
    expect('passwordHash' in result).toBe(false);
  });

  it('throws EMAIL_ALREADY_EXISTS when a user with the normalized email already exists', async () => {
    mockUserRepository.findByEmail.mockResolvedValue({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Existing User',
      email: 'alice@example.com',
      passwordHash: '$2b$10$existinghash',
      role: 'user',
      createdAt: baseDate,
      updatedAt: baseDate,
    });

    await expect(
      authService.register({
        name: 'Alice',
        email: 'ALICE@example.com',
        password: 'Password123!',
      })
    ).rejects.toBe(ERRORS.EMAIL_ALREADY_EXISTS);

    expect(mockPasswordHasher.hash).not.toHaveBeenCalled();
    expect(mockUserRepository.create).not.toHaveBeenCalled();
  });

  it('never passes an admin role to repository even if extra properties exist on input', async () => {
    mockUserRepository.findByEmail.mockResolvedValue(null);
    mockPasswordHasher.hash.mockResolvedValue('$2b$10$hashedvalue');
    mockUserRepository.create.mockResolvedValue({
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Bob',
      email: 'bob@example.com',
      passwordHash: '$2b$10$hashedvalue',
      role: 'user',
      createdAt: baseDate,
      updatedAt: baseDate,
    });

    const payloadWithRole = {
      name: 'Bob',
      email: 'bob@example.com',
      password: 'Password123!',
      role: 'admin',
    };

    const result = await authService.register(payloadWithRole);

    expect(mockUserRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'user' })
    );
    expect(result.role).toBe('user');
  });
});
