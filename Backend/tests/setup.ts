import { closeDefaultRedisClient } from '../src/config/redis';

const initialRedisUrl = process.env.REDIS_URL;

beforeAll(() => {
  const testPath = expect.getState().testPath ?? '';
  if (/[\\/]tests[\\/]unit[\\/]/.test(testPath)) {
    if (initialRedisUrl === undefined) {
      delete process.env.REDIS_URL;
    } else {
      process.env.REDIS_URL = initialRedisUrl;
    }
  }
});

afterAll(async () => {
  await closeDefaultRedisClient();
});
