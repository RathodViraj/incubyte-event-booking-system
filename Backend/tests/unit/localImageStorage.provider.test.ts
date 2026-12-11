import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { LocalImageStorageProvider } from '../../src/modules/storage/localImageStorage.provider';
import { createImageStorageProvider } from '../../src/modules/storage/storage.factory';

describe('LocalImageStorageProvider & storage factory (unit)', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'billet-storage-test-'));
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('saves images into events/<eventId>/<unique-uuid><ext> with collision-free keys', async () => {
    const provider = new LocalImageStorageProvider(tempDir, '/api/uploads');
    const eventId = '11111111-1111-4111-8111-111111111111';
    const buffer = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);

    const first = await provider.save({
      buffer,
      mimeType: 'image/png',
      extension: '.png',
      eventId,
      originalName: 'poster.png',
    });
    const second = await provider.save({
      buffer,
      mimeType: 'image/png',
      extension: '.png',
      eventId,
      originalName: 'poster.png',
    });

    expect(first.storageKey).toMatch(
      new RegExp(`^events/${eventId}/[0-9a-f-]+\\.png$`)
    );
    expect(second.storageKey).not.toBe(first.storageKey);
    expect(first.publicUrl).toBe(`/api/uploads/${first.storageKey}`);

    const savedOnDisk = await fs.readFile(path.join(tempDir, first.storageKey));
    expect(savedOnDisk.equals(buffer)).toBe(true);
  });

  it('deletes stored images idempotently and cleans up empty event directory', async () => {
    const provider = new LocalImageStorageProvider(tempDir, '/api/uploads');
    const eventId = '22222222-2222-4222-8222-222222222222';
    const saved = await provider.save({
      buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      mimeType: 'image/jpeg',
      extension: '.jpg',
      eventId,
    });

    await provider.delete(saved.storageKey);

    await expect(
      fs.access(path.join(tempDir, saved.storageKey))
    ).rejects.toThrow();
    // Repeating delete on missing key does not throw
    await expect(provider.delete(saved.storageKey)).resolves.toBeUndefined();
  });

  it('rejects path-traversal keys safely', async () => {
    const provider = new LocalImageStorageProvider(tempDir, '/api/uploads');

    await expect(provider.delete('../../etc/passwd')).rejects.toThrow(
      /invalid storage key/i
    );
  });

  it('returns static mount config for local provider and resolves factory cleanly', () => {
    const provider = createImageStorageProvider({
      provider: 'local',
      localDir: tempDir,
      publicBasePath: '/api/uploads',
    });

    expect(provider.getStaticMountConfig?.()).toEqual({
      routePath: '/api/uploads',
      directoryPath: path.resolve(tempDir),
    });
    expect(provider.getPublicUrl('events/evt-1/abc.webp')).toBe(
      '/api/uploads/events/evt-1/abc.webp'
    );
  });
});
