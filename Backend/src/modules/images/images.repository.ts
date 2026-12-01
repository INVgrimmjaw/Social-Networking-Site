import { db } from '../../prisma/db';
import type { ImagesRepository } from './images.types';

// The only file in the images module that talks to the database.
export const imagesRepository: ImagesRepository = {
  create(image) {
    return db.image.create({ data: image });
  },

  findById(imageId) {
    return db.image.findUnique({ where: { imageId } });
  },

  async findOwnedIds(ownerId, imageIds) {
    const rows = await db.image.findMany({ where: { ownerId, imageId: { in: imageIds } }, select: { imageId: true } });
    return rows.map((row) => row.imageId);
  },
};
