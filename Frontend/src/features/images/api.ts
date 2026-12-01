import { apiRequest } from '../../shared/api/client';
import type { UploadedImage } from './types';

// The only place the images feature talks to the backend.
export const imagesApi = {
  // Sends one image file. The server checks it really is an image, then keeps a cleaned copy.
  upload: (file: File) =>
    apiRequest<{ image: UploadedImage }>('/images', { method: 'POST', body: file }).then((data) => data.image),
};
