import type { z } from 'zod';
import { ApiError } from './ApiError';

// Checks a request body against a zod schema. On failure it responds 400 listing every problem.
export const parseBody = <T extends z.ZodType>(schema: T, body: unknown): z.output<T> => {
  const result = schema.safeParse(body ?? {});
  if (!result.success) {
    throw new ApiError(400, 'Invalid input', result.error.issues.map((issue) => issue.message));
  }
  return result.data;
};
