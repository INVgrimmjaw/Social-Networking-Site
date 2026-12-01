import type { RateLimit } from '../../shared/http/rateLimit';

// The image formats people can upload. A file's format is read from the bytes it starts with, never
// from its name or the type the browser reports, so videos, PDFs, SVGs and everything else are refused.
// To accept another format: add it here, give it encoder settings in images.processing.ts (sharp must
// be able to read and write it), and add it to Frontend/src/features/images/options.ts.
export const IMAGE_FORMATS = {
  jpeg: { name: 'JPEG', contentType: 'image/jpeg', extension: 'jpg', signature: [{ at: 0, bytes: [0xff, 0xd8, 0xff] }] },
  png: {
    name: 'PNG',
    contentType: 'image/png',
    extension: 'png',
    signature: [{ at: 0, bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] }],
  },
  webp: {
    name: 'WebP',
    contentType: 'image/webp',
    extension: 'webp',
    signature: [
      { at: 0, bytes: 'RIFF' },
      { at: 8, bytes: 'WEBP' },
    ],
  },
  gif: { name: 'GIF', contentType: 'image/gif', extension: 'gif', signature: [{ at: 0, bytes: 'GIF8' }] }, // GIF87a and GIF89a
} as const satisfies Record<
  string,
  // signature: the bytes every file of the format has at those offsets, as numbers or ASCII text.
  { name: string; contentType: string; extension: string; signature: readonly { at: number; bytes: string | readonly number[] }[] }
>;

export type ImageFormat = keyof typeof IMAGE_FORMATS;

// The biggest upload accepted, in bytes. The frontend mirrors it in Frontend/src/features/images/options.ts.
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

// Images with more pixels than this are refused before they're decoded, so a small file can't unpack
// into a huge picture that fills the server's memory. 60 million fits a 48-megapixel phone photo.
// Every frame of an animation counts.
export const MAX_INPUT_PIXELS = 60_000_000;

// Bigger images are scaled down to fit inside this many pixels on each side, keeping their shape.
export const MAX_DIMENSION = 2560;

// For formats that lose some detail when saved (JPEG and WebP): 1 to 100, higher looks better but is bigger.
export const OUTPUT_QUALITY = 85;

// Per logged-in user: each upload costs disk space and image processing time.
export const IMAGE_RATE_LIMITS = {
  upload: { name: 'images-upload', max: 60, windowMs: 60 * 60_000, key: 'user' },
} satisfies Record<string, RateLimit>;
