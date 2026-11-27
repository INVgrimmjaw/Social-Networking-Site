import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ApiError } from '../utils/ApiError';

export const notFound: RequestHandler = (req) => {
  throw new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`);
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof ApiError) {
    res.status(err.statusCode).json({ success: false, statusCode: err.statusCode, message: err.message, errors: err.errors });
    return;
  }

  // express.json() errors, such as malformed JSON or a body that is too large, carry a 4xx status.
  const isClientError = typeof err?.status === 'number' && err.status >= 400 && err.status < 500;
  if (isClientError) {
    res.status(err.status).json({ success: false, statusCode: err.status, message: err.message, errors: [] });
    return;
  }

  console.error(err);
  res.status(500).json({ success: false, statusCode: 500, message: 'Internal server error', errors: [] });
};
