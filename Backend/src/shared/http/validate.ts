import type { z } from 'zod';
import { ApiError } from './ApiError';

// Checks request input (a body or a query string) against a zod schema.
// On failure it responds 400 listing every problem.
export const parseInput = <T extends z.ZodType>(schema: T, input: unknown): z.output<T> => {
  const result = schema.safeParse(input ?? {});
  if (!result.success) {
    throw new ApiError(400, 'Invalid input', result.error.issues.map((issue) => issue.message));
  }
  return result.data;
};
