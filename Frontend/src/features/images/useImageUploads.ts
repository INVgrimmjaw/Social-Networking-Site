import { useEffect, useRef, useState } from 'react';
import { imagesApi } from './api';
import { imageFileProblem } from './checkImageFile';
import type { UploadedImage } from './types';

// One chosen file. previewUrl shows it on the page while it uploads.
export type ImageUpload = {
  id: number;
  file: File;
  previewUrl: string;
  status: 'uploading' | 'done' | 'failed';
  image: UploadedImage | null; // once uploaded
  error: unknown; // once failed
};

let nextUploadId = 1;

// Uploads images the moment they're chosen, up to `limit`, so they're ready when the form is sent.
// Show them with <ImageUploader>.
export function useImageUploads(limit: number) {
  const [uploads, setUploads] = useState<ImageUpload[]>([]);
  // Why chosen files weren't added, such as a PDF or one image too many.
  const [rejected, setRejected] = useState<string[]>([]);

  // A preview URL keeps its file in memory until it's revoked, so revoke what's left on unmount.
  const uploadsRef = useRef(uploads);
  useEffect(() => {
    uploadsRef.current = uploads;
  });
  useEffect(() => () => uploadsRef.current.forEach((upload) => URL.revokeObjectURL(upload.previewUrl)), []);

  // Results for an upload that was removed meanwhile change nothing.
  const update = (id: number, change: Partial<ImageUpload>) =>
    setUploads((current) => current.map((upload) => (upload.id === id ? { ...upload, ...change } : upload)));

  function add(files: File[]) {
    const problems: string[] = [];
    const added: ImageUpload[] = [];
    for (const file of files) {
      const problem = imageFileProblem(file);
      if (problem) {
        problems.push(problem);
      } else if (uploads.length + added.length >= limit) {
        problems.push(`You can add up to ${limit} images.`);
        break;
      } else {
        const previewUrl = URL.createObjectURL(file);
        added.push({ id: nextUploadId++, file, previewUrl, status: 'uploading', image: null, error: null });
      }
    }

    setRejected(problems);
    setUploads((current) => [...current, ...added]);
    for (const upload of added) {
      imagesApi.upload(upload.file).then(
        (image) => update(upload.id, { status: 'done', image }),
        (error: unknown) => update(upload.id, { status: 'failed', error }),
      );
    }
  }

  function remove(id: number) {
    const upload = uploads.find((candidate) => candidate.id === id);
    if (upload) URL.revokeObjectURL(upload.previewUrl);
    setUploads((current) => current.filter((candidate) => candidate.id !== id));
    setRejected([]);
  }

  function reset() {
    uploads.forEach((upload) => URL.revokeObjectURL(upload.previewUrl));
    setUploads([]);
    setRejected([]);
  }

  return {
    uploads,
    rejected,
    add,
    remove,
    reset,
    uploading: uploads.some((upload) => upload.status === 'uploading'),
    failed: uploads.some((upload) => upload.status === 'failed'),
    // The uploaded images' IDs, in the order they were chosen.
    imageIds: uploads.flatMap((upload) => (upload.image ? [upload.image.imageId] : [])),
  };
}

export type ImageUploads = ReturnType<typeof useImageUploads>;
