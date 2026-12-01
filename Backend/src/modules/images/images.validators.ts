import { z } from 'zod';

export const imageParamsSchema = z.object({
  imageId: z.uuid('imageId must be an image ID'),
});
