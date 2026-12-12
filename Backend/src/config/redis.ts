import Redis from 'ioredis';
import {
  InMemoryTokenBlacklistService,
  ITokenBlacklistService,
  RedisTokenBlacklistService,
} from '../modules/auth/tokenBlacklist.service';

let redisClient: Redis | null = null;
let configuredRedisUrl: string | null = null;
let fallbackBlacklistService: InMemoryTokenBlacklistService | null = null;

function createRedisInstance(url: string): Redis {
  const client = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    retryStrategy: (times) => {
      if (times > 3) {
        return null;
      }
      return Math.min(times * 200, 1000);
    },
  });

  client.on('error', () => {
    // Prevent unhandled error crashes; callers surface command failures cleanly.
  });

  return client;
}

export function getRedisClient(): Redis | null {
  const rawUrl = process.env.REDIS_URL?.trim();
  if (!rawUrl) {
    return null;
  }

  if (!redisClient || configuredRedisUrl !== rawUrl) {
    if (redisClient) {
      void redisClient.quit().catch(() => undefined);
    }
    redisClient = createRedisInstance(rawUrl);
    configuredRedisUrl = rawUrl;
  }

  return redisClient;
}

export function getDefaultTokenBlacklistService(): ITokenBlacklistService {
  const dynamicDelegate: ITokenBlacklistService = {
    async blacklistToken(tokenIdOrKey, expiresAtUnixSeconds) {
      const client = getRedisClient();
      if (client) {
        const service = new RedisTokenBlacklistService(client);
        await service.blacklistToken(tokenIdOrKey, expiresAtUnixSeconds);
        return;
      }
      if (!fallbackBlacklistService) {
        fallbackBlacklistService = new InMemoryTokenBlacklistService();
      }
      await fallbackBlacklistService.blacklistToken(
        tokenIdOrKey,
        expiresAtUnixSeconds
      );
    },
    async isTokenBlacklisted(tokenIdOrKey) {
      const client = getRedisClient();
      if (client) {
        const service = new RedisTokenBlacklistService(client);
        return service.isTokenBlacklisted(tokenIdOrKey);
      }
      if (!fallbackBlacklistService) {
        return false;
      }
      return fallbackBlacklistService.isTokenBlacklisted(tokenIdOrKey);
    },
  };

  return dynamicDelegate;
}

export async function closeDefaultRedisClient(): Promise<void> {
  if (!redisClient) {
    return;
  }

  const clientToClose = redisClient;
  redisClient = null;
  configuredRedisUrl = null;

  if (clientToClose.status === 'wait') {
    clientToClose.disconnect();
    return;
  }

  try {
    await clientToClose.quit();
  } catch {
    clientToClose.disconnect();
  }
}
