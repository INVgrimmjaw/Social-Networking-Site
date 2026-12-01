import express, { Router, type RequestHandler } from 'express';
import { ApiError } from '../../shared/http/ApiError';
import { rateLimit } from '../../shared/http/rateLimit';
import { requireAuth } from '../auth';
import { show, upload } from './images.controller';
import { IMAGE_RATE_LIMITS, MAX_UPLOAD_BYTES } from './images.options';

// Reads the upload into req.body as raw bytes, whatever Content-Type it was sent with: the content is
// checked later, not the label. An upload over the limit is refused with a readable message.
const readRawBody = express.raw({ type: () => true, limit: MAX_UPLOAD_BYTES });
const readUpload: RequestHandler = (req, res, next) => {
  readRawBody(req, res, (error?: unknown) => {
    if ((error as { type?: string } | undefined)?.type === 'entity.too.large') {
      next(new ApiError(413, `Images can be at most ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB`));
      return;
    }
    next(error);
  });
};

const router = Router();

router.post('/', requireAuth, rateLimit(IMAGE_RATE_LIMITS.upload), readUpload, upload);
router.get('/:imageId', show);

export default router;
