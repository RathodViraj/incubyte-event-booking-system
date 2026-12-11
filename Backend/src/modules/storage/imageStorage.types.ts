export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const MAX_IMAGE_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_IMAGES_PER_EVENT = 3;

export const MIME_TYPE_TO_EXTENSION: Record<AllowedImageMimeType, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export interface SaveImageInput {
  buffer: Buffer;
  mimeType: AllowedImageMimeType;
  extension: string;
  eventId: string;
  originalName?: string;
}

export interface StoredImageObject {
  storageKey: string;
  publicUrl: string;
}

export interface StaticMountConfig {
  routePath: string;
  directoryPath: string;
}

/**
 * Storage-provider-agnostic interface for event image persistence.
 * Swap implementations (e.g., Local Disk -> Azure Blob / S3) in `storage.factory.ts`
 * without altering controllers, services, or repositories.
 */
export interface IImageStorageProvider {
  save(input: SaveImageInput): Promise<StoredImageObject>;
  delete(storageKey: string): Promise<void>;
  getPublicUrl(storageKey: string): string;
  getStaticMountConfig?(): StaticMountConfig | null;
}
