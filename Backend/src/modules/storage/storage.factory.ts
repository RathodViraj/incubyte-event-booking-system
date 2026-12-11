import path from 'path';
import { IImageStorageProvider } from './imageStorage.types';
import { LocalImageStorageProvider } from './localImageStorage.provider';

export type StorageProviderKind = 'local' | 'blob';

export interface CreateStorageProviderOptions {
  provider?: StorageProviderKind;
  localDir?: string;
  publicBasePath?: string;
}

export function createImageStorageProvider(
  options: CreateStorageProviderOptions = {}
): IImageStorageProvider {
  const kind =
    options.provider ??
    (process.env.IMAGE_STORAGE_PROVIDER as StorageProviderKind | undefined) ??
    'local';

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

  throw new Error(
    `Storage provider "${kind}" is not configured yet. Implement a blob IImageStorageProvider and register it in storage.factory.ts.`
  );
}
