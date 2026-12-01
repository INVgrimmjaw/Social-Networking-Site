import { API_BASE_URL } from '../../config';

// Where an uploaded image loads from: the backend's GET /api/images/:imageId. Every image on the page
// gets its address here, so serving images from somewhere else later means changing only this.
export const imageUrl = (imageId: string) => `${API_BASE_URL}/images/${encodeURIComponent(imageId)}`;
