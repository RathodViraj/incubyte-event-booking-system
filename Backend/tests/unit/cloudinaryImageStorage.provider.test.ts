import { CloudinaryImageStorageProvider } from '../../src/modules/storage/cloudinaryImageStorage.provider';
import { LocalImageStorageProvider } from '../../src/modules/storage/localImageStorage.provider';
import { createImageStorageProvider } from '../../src/modules/storage/storage.factory';

describe('CloudinaryImageStorageProvider & storage factory (unit)', () => {
  const validConfig = {
    cloudName: 'demo-cloud',
    apiKey: '123456789012345',
    apiSecret: 'super-secret-cloudinary-key',
    folder: 'billet-test',
  };

  const savedEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...savedEnv };
  });

  it('uploads image buffers via upload_stream into folder/events/<eventId> and returns storageKey + secure publicUrl', async () => {
    const mockUploadStream = jest.fn(
      (
        options: {
          folder?: string;
          public_id?: string;
          resource_type?: string;
        },
        callback: (
          err: Error | null,
          result?: { public_id: string; secure_url: string }
        ) => void
      ) => {
        const chunks: Buffer[] = [];
        return {
          write: (chunk: Buffer) => {
            chunks.push(chunk);
            return true;
          },
          end: (finalChunk?: Buffer) => {
            if (finalChunk) chunks.push(finalChunk);
            const fullPublicId = `${options.folder}/${options.public_id}`;
            callback(null, {
              public_id: fullPublicId,
              secure_url: `https://res.cloudinary.com/demo-cloud/image/upload/v170000/${fullPublicId}.png`,
            });
          },
        };
      }
    );

    const provider = new CloudinaryImageStorageProvider(validConfig, {
      uploadBuffer: async (buffer, options) =>
        new Promise((resolve, reject) => {
          const stream = mockUploadStream(options, (err, result) => {
            if (err || !result) reject(err ?? new Error('Upload failed'));
            else resolve(result);
          });
          stream.end(buffer);
        }),
      destroyAsset: jest.fn(),
      buildUrl: (publicId) =>
        `https://res.cloudinary.com/${validConfig.cloudName}/image/upload/${publicId}`,
    });

    const eventId = '11111111-1111-4111-8111-111111111111';
    const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

    const first = await provider.save({
      buffer: pngBuffer,
      mimeType: 'image/png',
      extension: '.png',
      eventId,
      originalName: 'stage.png',
    });
    const second = await provider.save({
      buffer: pngBuffer,
      mimeType: 'image/png',
      extension: '.png',
      eventId,
      originalName: 'stage.png',
    });

    expect(first.storageKey).toMatch(
      new RegExp(`^billet-test/events/${eventId}/[0-9a-f-]+$`)
    );
    expect(second.storageKey).not.toBe(first.storageKey);
    expect(first.publicUrl).toBe(
      `https://res.cloudinary.com/demo-cloud/image/upload/v170000/${first.storageKey}.png`
    );
    expect(provider.getStaticMountConfig()).toBeNull();
  });

  it('rejects invalid eventId safely before invoking upload', async () => {
    const uploadBuffer = jest.fn();
    const provider = new CloudinaryImageStorageProvider(validConfig, {
      uploadBuffer,
      destroyAsset: jest.fn(),
      buildUrl: jest.fn(),
    });

    await expect(
      provider.save({
        buffer: Buffer.from([1, 2, 3]),
        mimeType: 'image/png',
        extension: '.png',
        eventId: '///',
      })
    ).rejects.toThrow(/invalid eventId/i);

    expect(uploadBuffer).not.toHaveBeenCalled();
  });

  it('deletes Cloudinary assets idempotently even when asset is already missing', async () => {
    const destroyAsset = jest
      .fn()
      .mockResolvedValueOnce({ result: 'ok' })
      .mockResolvedValueOnce({ result: 'not found' })
      .mockResolvedValueOnce({ result: 'error' });

    const provider = new CloudinaryImageStorageProvider(validConfig, {
      uploadBuffer: jest.fn(),
      destroyAsset,
      buildUrl: (id) =>
        `https://res.cloudinary.com/${validConfig.cloudName}/image/upload/${id}`,
    });

    await expect(
      provider.delete('billet-test/events/evt-1/abc')
    ).resolves.toBeUndefined();
    await expect(
      provider.delete('billet-test/events/evt-1/missing')
    ).resolves.toBeUndefined();
    await expect(
      provider.delete('billet-test/events/evt-1/broken')
    ).rejects.toThrow(/cloudinary delete failed/i);

    await expect(provider.delete('   ')).rejects.toThrow(
      /invalid storage key/i
    );
  });

  it('builds HTTPS delivery URLs via getPublicUrl()', () => {
    const provider = new CloudinaryImageStorageProvider(validConfig);
    const url = provider.getPublicUrl('/billet-test/events/evt-1/poster-id');

    expect(url).toMatch(
      /^https:\/\/res\.cloudinary\.com\/demo-cloud\/image\/upload\/.*billet-test\/events\/evt-1\/poster-id$/
    );
  });

  it('resolves Cloudinary or Local storage provider cleanly in createImageStorageProvider()', () => {
    delete process.env.IMAGE_STORAGE_PROVIDER;
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;

    expect(createImageStorageProvider()).toBeInstanceOf(
      LocalImageStorageProvider
    );

    process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
    process.env.CLOUDINARY_API_KEY = '123456';
    process.env.CLOUDINARY_API_SECRET = 'secret-value';

    expect(createImageStorageProvider()).toBeInstanceOf(
      CloudinaryImageStorageProvider
    );

    expect(createImageStorageProvider({ provider: 'local' })).toBeInstanceOf(
      LocalImageStorageProvider
    );

    delete process.env.CLOUDINARY_API_SECRET;
    process.env.IMAGE_STORAGE_PROVIDER = 'cloudinary';

    expect(() => createImageStorageProvider()).toThrow(
      /CLOUDINARY_API_SECRET/i
    );
  });
});
