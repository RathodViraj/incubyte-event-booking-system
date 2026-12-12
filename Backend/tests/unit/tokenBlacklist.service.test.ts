import {
  InMemoryTokenBlacklistService,
  RedisTokenBlacklistService,
  resolveTokenBlacklistKey,
  type IRedisBlacklistClient,
} from '../../src/modules/auth/tokenBlacklist.service';

describe('TokenBlacklistService (unit)', () => {
  describe('RedisTokenBlacklistService', () => {
    let mockRedis: jest.Mocked<IRedisBlacklistClient>;
    let service: RedisTokenBlacklistService;

    beforeEach(() => {
      mockRedis = {
        set: jest.fn().mockResolvedValue('OK'),
        exists: jest.fn().mockResolvedValue(0),
      };
      service = new RedisTokenBlacklistService(mockRedis, 'auth:blacklist:');
    });

    it('stores blacklisted token key in Redis with remaining TTL seconds', async () => {
      const futureExp = Math.floor(Date.now() / 1000) + 604800; // 7 days
      await service.blacklistToken('jti-abc-123', futureExp);

      expect(mockRedis.set).toHaveBeenCalledTimes(1);
      const [key, value, mode, ttl] = mockRedis.set.mock.calls[0];
      expect(key).toBe('auth:blacklist:jti-abc-123');
      expect(value).toBe('1');
      expect(mode).toBe('EX');
      expect(ttl).toBeGreaterThan(604790);
      expect(ttl).toBeLessThanOrEqual(604805);
    });

    it('skips Redis write when token is already expired', async () => {
      const pastExp = Math.floor(Date.now() / 1000) - 10;
      await service.blacklistToken('jti-expired', pastExp);

      expect(mockRedis.set).not.toHaveBeenCalled();
    });

    it('checks token revocation status via Redis exists', async () => {
      mockRedis.exists.mockResolvedValueOnce(1).mockResolvedValueOnce(0);

      expect(await service.isTokenBlacklisted('jti-revoked')).toBe(true);
      expect(await service.isTokenBlacklisted('jti-active')).toBe(false);
      expect(mockRedis.exists).toHaveBeenNthCalledWith(
        1,
        'auth:blacklist:jti-revoked'
      );
      expect(mockRedis.exists).toHaveBeenNthCalledWith(
        2,
        'auth:blacklist:jti-active'
      );
    });
  });

  describe('InMemoryTokenBlacklistService', () => {
    it('tracks blacklisted tokens until expiration and supports deterministic hash fallback key', async () => {
      const service = new InMemoryTokenBlacklistService();
      const nowSec = Math.floor(Date.now() / 1000);

      const fallbackKey = resolveTokenBlacklistKey('raw.jwt.token', {});
      expect(fallbackKey).toMatch(/^sha256:/);
      expect(resolveTokenBlacklistKey('raw.jwt.token', { jti: 'jti-1' })).toBe(
        'jti-1'
      );

      await service.blacklistToken('jti-active', nowSec + 300);
      await service.blacklistToken('jti-expired', nowSec - 10);

      expect(await service.isTokenBlacklisted('jti-active')).toBe(true);
      expect(await service.isTokenBlacklisted('jti-expired')).toBe(false);
    });
  });
});
