import { randomUUID } from 'node:crypto';
import { ApiError } from '../../shared/http/ApiError';
import { IMAGE_FORMATS } from './images.options';
import { prepareImage } from './images.processing';
import { imagesRepository } from './images.repository';
import { localDiskStorage } from './images.storage';
import type { ImageFile, ImageRecord, ImageStorage, ImageView } from './images.types';

// Where image files are kept. To move them off this computer, replace this with another ImageStorage.
const storage: ImageStorage = localDiskStorage;

const toImageView = ({ imageId, width, height }: ImageRecord): ImageView => ({ imageId, width, height });

// Checks and cleans an uploaded file (see images.processing.ts), then stores it as ownerId's image.
export async function uploadImage(ownerId: string, bytes: Buffer): Promise<ImageView> {
  const image = await prepareImage(bytes);
  const { contentType, extension } = IMAGE_FORMATS[image.format];
  const imageId = randomUUID();
  const storageKey = `${imageId}.${extension}`;

  // The file is stored first, so every row in the database has its file.
  await storage.save(storageKey, image.bytes, contentType);
  try {
    const record = await imagesRepository.create({
      imageId,
      ownerId,
      storageKey,
      contentType,
      byteSize: image.bytes.length,
      width: image.width,
      height: image.height,
    });
    return toImageView(record);
  } catch (error) {
    await storage.remove(storageKey).catch(() => {});
    throw error;
  }
}

// The file for GET /api/images/:imageId.
export async function openImage(imageId: string): Promise<ImageFile> {
  const image = await imagesRepository.findById(imageId);
  const stream = image ? await storage.read(image.storageKey) : null;
  if (!image || !stream) throw new ApiError(404, 'Image not found');
  return { stream, contentType: image.contentType, byteSize: image.byteSize };
}

// For other modules, before they put images in a post or a profile: refuses unless every image exists
// and was uploaded by ownerId, so nobody can use someone else's upload.
export async function assertOwnsImages(ownerId: string, imageIds: string[]): Promise<void> {
  if (imageIds.length === 0) return;
  const owned = new Set(await imagesRepository.findOwnedIds(ownerId, imageIds));
  if (!imageIds.every((imageId) => owned.has(imageId))) {
    throw new ApiError(400, "An image wasn't found. Try uploading it again.");
  }
}
