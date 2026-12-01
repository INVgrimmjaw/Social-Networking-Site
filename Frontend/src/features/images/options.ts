// Mirrors IMAGE_FORMATS and MAX_UPLOAD_BYTES in Backend/src/modules/images/images.options.ts.
// The backend checks every upload itself; these only let the page turn a wrong file away straight away.
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const ACCEPTED_IMAGE_NAMES = 'JPEG, PNG, WebP or GIF';
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
