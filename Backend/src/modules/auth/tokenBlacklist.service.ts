import crypto from 'crypto';

export interface IRedisBlacklistClient {
  set(
    key: string,
    value: string,
    expiryMode: 'EX',
    seconds: number
  ): Promise<unknown>;
  exists(key: string): Promise<number>;
}

export interface ITokenBlacklistService {
  blacklistToken(
    tokenIdOrKey: string,
    expiresAtUnixSeconds?: number
  ): Promise<void>;
  isTokenBlacklisted(tokenIdOrKey: string): Promise<boolean>;
}

export function resolveTokenBlacklistKey(
  rawToken: string,
  payload?: { jti?: string }
): string {
  if (payload?.jti && payload.jti.trim().length > 0) {
    return payload.jti.trim();
  }
  const digest = crypto.createHash('sha256').update(rawToken).digest('hex');
  return `sha256:${digest}`;
}

export class RedisTokenBlacklistService implements ITokenBlacklistService {
  constructor(
    private readonly redisClient: IRedisBlacklistClient,
    private readonly keyPrefix: string = 'auth:blacklist:'
  ) {}

  private formatKey(tokenIdOrKey: string): string {
    return `${this.keyPrefix}${tokenIdOrKey}`;
  }

  async blacklistToken(
    tokenIdOrKey: string,
    expiresAtUnixSeconds?: number
  ): Promise<void> {
    const nowSeconds = Math.floor(Date.now() / 1000);
    const defaultTtlSeconds = 7 * 24 * 60 * 60;
    const ttlSeconds =
      typeof expiresAtUnixSeconds === 'number'
        ? Math.ceil(expiresAtUnixSeconds - nowSeconds)
        : defaultTtlSeconds;

    if (ttlSeconds <= 0) {
      return;
    }

    await this.redisClient.set(
      this.formatKey(tokenIdOrKey),
      '1',
      'EX',
      ttlSeconds
    );
  }

  async isTokenBlacklisted(tokenIdOrKey: string): Promise<boolean> {
    const found = await this.redisClient.exists(this.formatKey(tokenIdOrKey));
    return found === 1;
  }
}

export class InMemoryTokenBlacklistService implements ITokenBlacklistService {
  private readonly entries = new Map<string, number>();

  async blacklistToken(
    tokenIdOrKey: string,
    expiresAtUnixSeconds?: number
  ): Promise<void> {
    const nowSeconds = Math.floor(Date.now() / 1000);
    const expiry =
      typeof expiresAtUnixSeconds === 'number'
        ? expiresAtUnixSeconds
        : nowSeconds + 7 * 24 * 60 * 60;

    if (expiry <= nowSeconds) {
      return;
    }

    this.entries.set(tokenIdOrKey, expiry);
  }

  async isTokenBlacklisted(tokenIdOrKey: string): Promise<boolean> {
    const expiry = this.entries.get(tokenIdOrKey);
    if (expiry === undefined) {
      return false;
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    if (expiry <= nowSeconds) {
      this.entries.delete(tokenIdOrKey);
      return false;
    }

    return true;
  }
}
