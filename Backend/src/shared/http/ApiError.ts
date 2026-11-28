// Throw this from any route to send an error response with that status code.
export class ApiError extends Error {
  readonly statusCode: number;
  readonly errors: string[];

  constructor(statusCode: number, message: string, errors: string[] = []) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errors = errors;
  }
}
