// Mirrors ImageView in Backend/src/modules/images/images.types.ts. Load it with imageUrl(imageId).
export type UploadedImage = {
  imageId: string;
  width: number; // in pixels
  height: number;
};
