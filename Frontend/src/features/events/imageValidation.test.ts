import { describe, expect, it } from 'vitest';
import {
  MAX_EVENT_IMAGES,
  MAX_IMAGE_SIZE_BYTES,
  validateSelectedImageFiles,
} from './imageValidation';

function makeMockFile(name: string, type: string, sizeBytes: number): File {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: sizeBytes });
  return file;
}

describe('imageValidation', () => {
  it('accepts up to 3 valid JPEG/PNG/WebP images within 10 MB', () => {
    const files = [
      makeMockFile('one.png', 'image/png', 1024),
      makeMockFile('two.jpg', 'image/jpeg', 2048),
      makeMockFile('three.webp', 'image/webp', MAX_IMAGE_SIZE_BYTES),
    ];

    expect(validateSelectedImageFiles(files, 0)).toBeNull();
  });

  it('rejects exceeding the maximum of 3 images per event', () => {
    const files = [
      makeMockFile('one.png', 'image/png', 1024),
      makeMockFile('two.png', 'image/png', 1024),
    ];

    expect(validateSelectedImageFiles(files, 2)).toMatch(
      new RegExp(`at most ${MAX_EVENT_IMAGES} images`, 'i')
    );
  });

  it('rejects unsupported file formats', () => {
    const files = [makeMockFile('doc.pdf', 'application/pdf', 1024)];

    expect(validateSelectedImageFiles(files, 0)).toMatch(
      /only jpeg, png, and webp/i
    );
  });

  it('rejects files larger than 10 MB', () => {
    const files = [
      makeMockFile('huge.png', 'image/png', MAX_IMAGE_SIZE_BYTES + 1),
    ];

    expect(validateSelectedImageFiles(files, 0)).toMatch(/10 mb/i);
  });
});
