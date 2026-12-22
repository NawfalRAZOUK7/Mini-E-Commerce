import { join } from 'node:path';

/** Where uploaded images are written: a Docker volume in production (#82). Read at each call. */
export function uploadsDir(): string {
  return process.env.UPLOADS_DIR ?? join(process.cwd(), 'uploads');
}

/** Public URL prefix of the uploaded images (served by Nginx, or by the API in development). */
export const UPLOADS_URL = '/api/uploads/';

/** 2 MB: enough for a product photo, small enough for the volume. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export type ImageType = 'jpg' | 'png' | 'webp';

/**
 * The real type of the file, read from its first bytes ("magic numbers").
 * The extension and the Content-Type are chosen by the client, so they are not trusted.
 */
export function detectImageType(bytes: Buffer): ImageType | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return 'jpg';
  }
  if (
    bytes.length >= 8 &&
    bytes
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'png';
  }
  if (
    bytes.length >= 12 &&
    bytes.toString('latin1', 0, 4) === 'RIFF' &&
    bytes.toString('latin1', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}
