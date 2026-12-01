import sharp, { type Sharp } from 'sharp';
import { ApiError } from '../../shared/http/ApiError';
import { IMAGE_FORMATS, MAX_DIMENSION, MAX_INPUT_PIXELS, OUTPUT_QUALITY, type ImageFormat } from './images.options';
import type { PreparedImage } from './images.types';

// How each format is saved again. Every format in IMAGE_FORMATS needs an entry here.
const ENCODER_OPTIONS: Record<ImageFormat, Parameters<Sharp['toFormat']>[1]> = {
  jpeg: { quality: OUTPUT_QUALITY },
  png: {}, // lossless
  webp: { quality: OUTPUT_QUALITY },
  gif: {},
};

const formatNames = Object.values(IMAGE_FORMATS).map((format) => format.name);
const ACCEPTED = `${formatNames.slice(0, -1).join(', ')} or ${formatNames.at(-1)}`;

const hasBytesAt = (bytes: Buffer, { at, bytes: expected }: { at: number; bytes: string | readonly number[] }) => {
  const signature = typeof expected === 'string' ? Buffer.from(expected, 'latin1') : Buffer.from(expected);
  return bytes.subarray(at, at + signature.length).equals(signature);
};

// Which accepted format the file is, judged by the bytes it starts with; null if none.
export const detectFormat = (bytes: Buffer): ImageFormat | null =>
  (Object.keys(IMAGE_FORMATS) as ImageFormat[]).find((format) =>
    IMAGE_FORMATS[format].signature.every((part) => hasBytesAt(bytes, part)),
  ) ?? null;

// Checks an upload and makes it safe to store and show:
// - only formats in IMAGE_FORMATS get through, judged by the file's content;
// - the picture is decoded and saved again, so a damaged file, or another kind of file dressed up as
//   an image, fails here;
// - it's turned upright, then metadata such as the camera's GPS location is dropped;
// - pictures bigger than MAX_DIMENSION are scaled down.
// Animated GIFs and WebPs keep their animation.
export async function prepareImage(bytes: Buffer): Promise<PreparedImage> {
  if (bytes.length === 0) throw new ApiError(400, 'Choose an image to upload');
  const format = detectFormat(bytes);
  if (!format) throw new ApiError(415, `Only images can be uploaded: ${ACCEPTED}`);

  let output: Buffer;
  try {
    output = await sharp(bytes, { animated: true, failOn: 'error', limitInputPixels: MAX_INPUT_PIXELS })
      .autoOrient()
      .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: 'inside', withoutEnlargement: true })
      .toFormat(format, ENCODER_OPTIONS[format])
      .toBuffer();
  } catch (error) {
    // sharp reports problems as plain errors; this is the wording it uses for MAX_INPUT_PIXELS.
    if (error instanceof Error && error.message.includes('pixel limit')) {
      throw new ApiError(413, `This image has too many pixels. The most is ${MAX_INPUT_PIXELS / 1_000_000} megapixels.`);
    }
    throw new ApiError(400, "This image couldn't be read. It may be damaged, so try another file.");
  }

  // An animation is kept as one tall strip of frames; pageHeight is the height of one frame.
  const { width, height, pageHeight } = await sharp(output, { animated: true }).metadata();
  return { bytes: output, format, width, height: pageHeight ?? height };
}
