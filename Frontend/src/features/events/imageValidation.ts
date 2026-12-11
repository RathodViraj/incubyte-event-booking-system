export const MAX_EVENT_IMAGES = 3;
export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export function validateSelectedImageFiles(
  files: File[],
  existingCount = 0
): string | null {
  if (files.length === 0) {
    return null;
  }

  if (existingCount + files.length > MAX_EVENT_IMAGES) {
    return `At most ${MAX_EVENT_IMAGES} images are allowed per event.`;
  }

  for (const file of files) {
    if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
      return `Unsupported format for "${file.name}". Only JPEG, PNG, and WebP images are allowed.`;
    }

    if (file.size <= 0) {
      return `"${file.name}" appears to be empty.`;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      return `"${file.name}" exceeds the 10 MB size limit.`;
    }
  }

  return null;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
