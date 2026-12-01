import { mkdir, open, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../../config/env';
import type { ImageStorage } from './images.types';

// Keeps image files on this computer's disk, in UPLOADS_DIR/images (Backend/uploads/images by default).
const folder = path.join(env.uploadsDir, 'images');

// Keys come from images.service.ts: an image ID plus an extension. Checking them anyway means
// a bad key can never point at a file outside the folder.
const pathFor = (key: string) => {
  if (!/^[A-Za-z0-9-]+\.[a-z0-9]+$/.test(key)) throw new Error(`Not an image storage key: ${key}`);
  return path.join(folder, key);
};

export const localDiskStorage: ImageStorage = {
  async save(key, bytes) {
    await mkdir(folder, { recursive: true });
    await writeFile(pathFor(key), bytes, { flag: 'wx' }); // 'wx' fails rather than replace a file
  },

  async read(key) {
    try {
      const file = await open(pathFor(key));
      return file.createReadStream(); // closes the file once it has been read
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  },

  async remove(key) {
    await rm(pathFor(key), { force: true });
  },
};
