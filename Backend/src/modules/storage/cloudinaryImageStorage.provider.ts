import { randomUUID } from 'crypto';
import { v2 as cloudinary } from 'cloudinary';
import {
  IImageStorageProvider,
  SaveImageInput,
  StaticMountConfig,
  StoredImageObject,
} from './imageStorage.types';

export interface CloudinaryStorageConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder?: string;
}

export interface CloudinaryUploadResult {
  public_id: string;
  secure_url: string;
}

export interface CloudinaryUploadOptions {
  folder: string;
  public_id: string;
  resource_type: 'image';
}

export interface CloudinaryClientAdapter {
  uploadBuffer(
    buffer: Buffer,
    options: CloudinaryUploadOptions
  ): Promise<CloudinaryUploadResult>;
  destroyAsset(publicId: string): Promise<{ result?: string }>;
  buildUrl(publicId: string): string;
}

function normalizePublicId(storageKey: string): string {
  const normalized = storageKey.trim().replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || normalized.includes('..')) {
    throw new Error('Invalid storage key');
  }
  return normalized;
}

function createDefaultAdapter(
  config: CloudinaryStorageConfig
): CloudinaryClientAdapter {
  const authOptions = {
    cloud_name: config.cloudName,
    api_key: config.apiKey,
    api_secret: config.apiSecret,
    secure: true,
  };

  return {
    uploadBuffer: (buffer, options) =>
      new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          {
            ...authOptions,
            folder: options.folder,
            public_id: options.public_id,
            resource_type: options.resource_type,
            overwrite: false,
            unique_filename: false,
          },
          (error, result) => {
            if (error || !result) {
              reject(error ?? new Error('Cloudinary upload failed'));
              return;
            }
            resolve({
              public_id: result.public_id,
              secure_url: result.secure_url,
            });
          }
        );

        uploadStream.end(buffer);
      }),

    destroyAsset: async (publicId) => {
      const response = (await cloudinary.uploader.destroy(publicId, {
        ...authOptions,
        resource_type: 'image',
        invalidate: true,
      })) as { result?: string };
      return response;
    },

    buildUrl: (publicId) =>
      cloudinary.url(publicId, {
        cloud_name: config.cloudName,
        secure: true,
        analytics: false,
      }),
  };
}

export class CloudinaryImageStorageProvider implements IImageStorageProvider {
  private readonly folderPrefix: string;
  private readonly adapter: CloudinaryClientAdapter;

  constructor(
    config: CloudinaryStorageConfig,
    adapter?: CloudinaryClientAdapter
  ) {
    if (!config.cloudName.trim()) {
      throw new Error('Cloudinary cloudName is required');
    }
    if (!config.apiKey.trim()) {
      throw new Error('Cloudinary apiKey is required');
    }
    if (!config.apiSecret.trim()) {
      throw new Error('Cloudinary apiSecret is required');
    }

    this.folderPrefix = (config.folder ?? 'billet')
      .trim()
      .replace(/^\/+|\/+$/g, '');
    this.adapter = adapter ?? createDefaultAdapter(config);
  }

  async save(input: SaveImageInput): Promise<StoredImageObject> {
    const safeEventId = input.eventId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeEventId) {
      throw new Error('Invalid eventId for image storage');
    }

    const folder = this.folderPrefix
      ? `${this.folderPrefix}/events/${safeEventId}`
      : `events/${safeEventId}`;
    const publicId = randomUUID();

    const uploaded = await this.adapter.uploadBuffer(input.buffer, {
      folder,
      public_id: publicId,
      resource_type: 'image',
    });

    return {
      storageKey: uploaded.public_id,
      publicUrl: uploaded.secure_url || this.getPublicUrl(uploaded.public_id),
    };
  }

  async delete(storageKey: string): Promise<void> {
    const publicId = normalizePublicId(storageKey);
    const response = await this.adapter.destroyAsset(publicId);

    if (response.result !== 'ok' && response.result !== 'not found') {
      throw new Error(
        `Cloudinary delete failed: ${response.result ?? 'unknown'}`
      );
    }
  }

  getPublicUrl(storageKey: string): string {
    const publicId = normalizePublicId(storageKey);
    return this.adapter.buildUrl(publicId);
  }

  getStaticMountConfig(): StaticMountConfig | null {
    return null;
  }
}
