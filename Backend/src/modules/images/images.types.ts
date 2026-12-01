import type { Readable } from 'node:stream';
import type { ImageFormat } from './images.options';

// An image as the API returns it. The file itself is at GET /api/images/:imageId.
export type ImageView = {
  imageId: string;
  width: number; // in pixels
  height: number;
};

// An image's row in the database.
export type ImageRecord = ImageView & {
  ownerId: string;
  storageKey: string;
  contentType: string;
  byteSize: number;
  createdAt: Date;
};

export type NewImage = Omit<ImageRecord, 'createdAt'>;

// An upload that images.processing.ts has checked and cleaned, ready to store.
export type PreparedImage = {
  bytes: Buffer;
  format: ImageFormat;
  width: number;
  height: number;
};

// An image file on its way to the browser, for GET /api/images/:imageId.
export type ImageFile = {
  stream: Readable;
  contentType: string;
  byteSize: number;
};

// Where image files are kept. images.storage.ts keeps them on local disk; to keep them somewhere else
// (S3, Cloudinary, ...) write another object with these methods and use it in images.service.ts.
export interface ImageStorage {
  // Stores a new file. Never replaces an existing one.
  save(key: string, bytes: Buffer, contentType: string): Promise<void>;
  // The file's contents, or null if there's no file under that key.
  read(key: string): Promise<Readable | null>;
  // Deletes the file, if it's there.
  remove(key: string): Promise<void>;
}

// Every database operation the images module needs. images.repository.ts implements it with Prisma.
export interface ImagesRepository {
  create(image: NewImage): Promise<ImageRecord>;
  findById(imageId: string): Promise<ImageRecord | null>;
  // Which of imageIds were uploaded by ownerId.
  findOwnedIds(ownerId: string, imageIds: string[]): Promise<string[]>;
}
