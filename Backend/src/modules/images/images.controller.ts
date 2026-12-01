import type { Request, Response } from 'express';
import { pipeline } from 'node:stream';
import { ApiError } from '../../shared/http/ApiError';
import { ApiResponse } from '../../shared/http/ApiResponse';
import { parseInput } from '../../shared/http/validate';
import { openImage, uploadImage } from './images.service';
import { imageParamsSchema } from './images.validators';

// POST /api/images: the request body is the image file itself, sent as it is (not as a form).
// Posts and profiles then refer to the image by the imageId in the response.
export const upload = async (req: Request, res: Response) => {
  if (!Buffer.isBuffer(req.body)) throw new ApiError(400, 'Send the image file as the request body');
  const image = await uploadImage(req.user!.userId, req.body);
  res.status(201).json(new ApiResponse(201, { image }, 'Image uploaded'));
};

// GET /api/images/:imageId: the image file. Like a link to a picture, it works without logging in,
// but image IDs can't be guessed. An ID always means the same file, so browsers may keep it for good.
export const show = async (req: Request, res: Response) => {
  const { imageId } = parseInput(imageParamsSchema, req.params);
  const { stream, contentType, byteSize } = await openImage(imageId);
  res.set({
    'Content-Type': contentType,
    'Content-Length': String(byteSize),
    'Cache-Control': 'public, max-age=31536000, immutable',
    // The browser must treat the file as nothing but an image, even when it's opened directly.
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  });
  pipeline(stream, res, (error) => {
    // Someone leaving the page before the image finished loading isn't worth logging.
    if (error && (error as NodeJS.ErrnoException).code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error(error);
  });
};
