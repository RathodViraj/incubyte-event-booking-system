import { randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import {
  IImageStorageProvider,
  SaveImageInput,
  StaticMountConfig,
  StoredImageObject,
} from './imageStorage.types';

function normalizeKey(storageKey: string): string {
  return storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
}

export class LocalImageStorageProvider implements IImageStorageProvider {
  private readonly resolvedBaseDir: string;
  private readonly normalizedBaseUrl: string;

  constructor(
    baseDir: string = process.env.LOCAL_UPLOAD_DIR ||
      path.resolve(process.cwd(), 'uploads'),
    publicBasePath: string = '/api/uploads'
  ) {
    this.resolvedBaseDir = path.resolve(baseDir);
    this.normalizedBaseUrl = publicBasePath.replace(/\/+$/, '');
  }

  private resolveSafePath(storageKey: string): string {
    const normalized = normalizeKey(storageKey);
    if (!normalized || normalized.includes('..')) {
      throw new Error('Invalid storage key');
    }

    const targetPath = path.resolve(this.resolvedBaseDir, normalized);
    const expectedPrefix = `${this.resolvedBaseDir}${path.sep}`;
    if (!targetPath.startsWith(expectedPrefix)) {
      throw new Error('Invalid storage key');
    }

    return targetPath;
  }

  async save(input: SaveImageInput): Promise<StoredImageObject> {
    const safeEventId = input.eventId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeEventId) {
      throw new Error('Invalid eventId for image storage');
    }

    const safeExtension = input.extension.startsWith('.')
      ? input.extension.toLowerCase()
      : `.${input.extension.toLowerCase()}`;

    const filename = `${randomUUID()}${safeExtension}`;
    const storageKey = `events/${safeEventId}/${filename}`;
    const targetPath = this.resolveSafePath(storageKey);

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, input.buffer);

    return {
      storageKey,
      publicUrl: this.getPublicUrl(storageKey),
    };
  }

  async delete(storageKey: string): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);

    try {
      await fs.unlink(targetPath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') {
        throw error;
      }
    }

    // Best-effort cleanup of empty event directory
    const parentDir = path.dirname(targetPath);
    if (parentDir !== this.resolvedBaseDir) {
      try {
        const remaining = await fs.readdir(parentDir);
        if (remaining.length === 0) {
          await fs.rmdir(parentDir);
        }
      } catch {
        // Ignore directory cleanup failures if directory does not exist or is busy
      }
    }
  }

  getPublicUrl(storageKey: string): string {
    return `${this.normalizedBaseUrl}/${normalizeKey(storageKey)}`;
  }

  getStaticMountConfig(): StaticMountConfig {
    return {
      routePath: this.normalizedBaseUrl,
      directoryPath: this.resolvedBaseDir,
    };
  }
}
