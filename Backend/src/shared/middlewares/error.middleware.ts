import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ApiError } from '../http/ApiError';

// Any request no route handled: a JSON 404, so API clients always get the usual error shape.
export const notFound: RequestHandler = (req) => {
  throw new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`);
};

// Turns every thrown error into a JSON response. Our own ApiErrors keep their status and message;
// anything unexpected becomes a 500 with a generic message, and the details go only to the server log.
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
