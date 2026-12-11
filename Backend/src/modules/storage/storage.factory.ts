import path from 'path';
import { CloudinaryImageStorageProvider } from './cloudinaryImageStorage.provider';
import { IImageStorageProvider } from './imageStorage.types';
import { LocalImageStorageProvider } from './localImageStorage.provider';

export type StorageProviderKind = 'local' | 'cloudinary' | 'blob';

export interface CreateStorageProviderOptions {
  provider?: StorageProviderKind;
  localDir?: string;
  publicBasePath?: string;
  cloudinary?: {
    cloudName?: string;
    apiKey?: string;
    apiSecret?: string;
    folder?: string;
  };
}

function hasCloudinaryEnv(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
    process.env.CLOUDINARY_API_KEY?.trim() &&
    process.env.CLOUDINARY_API_SECRET?.trim()
  );
}

export function createImageStorageProvider(
  options: CreateStorageProviderOptions = {}
): IImageStorageProvider {
  const configuredKind =
    options.provider ??
    (process.env.IMAGE_STORAGE_PROVIDER?.trim() as
      StorageProviderKind | undefined);

  const kind: StorageProviderKind =
    configuredKind || (hasCloudinaryEnv() ? 'cloudinary' : 'local');

  if (kind === 'local') {
    const dir =
      options.localDir ??
      process.env.LOCAL_UPLOAD_DIR ??
      path.resolve(process.cwd(), 'uploads');
    return new LocalImageStorageProvider(
      dir,
      options.publicBasePath ?? '/api/uploads'
    );
  }

  if (kind === 'cloudinary') {
    const cloudName =
      options.cloudinary?.cloudName ??
      process.env.CLOUDINARY_CLOUD_NAME?.trim();
    const apiKey =
      options.cloudinary?.apiKey ?? process.env.CLOUDINARY_API_KEY?.trim();
    const apiSecret =
      options.cloudinary?.apiSecret ??
      process.env.CLOUDINARY_API_SECRET?.trim();
    const folder =
      options.cloudinary?.folder ??
      process.env.CLOUDINARY_FOLDER?.trim() ??
      'billet';

    if (!cloudName) {
      throw new Error(
        'Missing CLOUDINARY_CLOUD_NAME environment variable for Cloudinary image storage'
      );
    }
    if (!apiKey) {
      throw new Error(
        'Missing CLOUDINARY_API_KEY environment variable for Cloudinary image storage'
      );
    }
    if (!apiSecret) {
      throw new Error(
        'Missing CLOUDINARY_API_SECRET environment variable for Cloudinary image storage'
      );
    }

    return new CloudinaryImageStorageProvider({
      cloudName,
      apiKey,
      apiSecret,
      folder,
    });
  }

  throw new Error(
    `Storage provider "${kind}" is not configured yet. Implement a blob IImageStorageProvider and register it in storage.factory.ts.`
  );
}
