import { ACCEPTED_IMAGE_NAMES, ACCEPTED_IMAGE_TYPES, MAX_IMAGE_BYTES } from './options';

// Why a chosen file can't be uploaded, or null if it looks fine. The server has the final say.
export function imageFileProblem(file: File): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return `${file.name} isn't an image that can be uploaded. Use ${ACCEPTED_IMAGE_NAMES}.`;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `${file.name} is too big. Images can be at most ${MAX_IMAGE_BYTES / (1024 * 1024)} MB.`;
  }
  return null;
}
