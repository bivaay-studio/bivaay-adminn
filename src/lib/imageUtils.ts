import { VALIDATION_LIMITS } from '../types';

/**
 * Compresses an uploaded image file onto an offscreen canvas so the resulting
 * data URL fits safely inside Firestore's per-field & 1MB document constraints.
 */
export function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('Invalid image data.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const maxEdge = 800;
        let { width, height } = img;
        if (width > maxEdge || height > maxEdge) {
          if (width >= height) {
            height = Math.round((height * maxEdge) / width);
            width = maxEdge;
          } else {
            width = Math.round((width * maxEdge) / height);
            height = maxEdge;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl.slice(0, VALIDATION_LIMITS.MAX_IMAGE_STR_LENGTH));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        let quality = 0.8;
        let compressed = canvas.toDataURL('image/jpeg', quality);
        while (compressed.length > VALIDATION_LIMITS.MAX_IMAGE_STR_LENGTH && quality > 0.35) {
          quality -= 0.1;
          compressed = canvas.toDataURL('image/jpeg', quality);
        }

        if (compressed.length > VALIDATION_LIMITS.MAX_IMAGE_STR_LENGTH) {
          reject(new Error('Image is too large after compression. Please choose a smaller photo.'));
          return;
        }
        resolve(compressed);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

/** Uploads to Cloudinary when configured, otherwise stores a compressed copy in Firestore. */
export async function uploadImage(file: File): Promise<string> {
  const cloud = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const preset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
  if (!cloud || !preset) return compressImageFile(file);
  const data = new FormData();
  data.append('file', file);
  data.append('upload_preset', preset);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', body: data });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error?.message ?? 'Cloudinary upload failed.');
  return json.secure_url.replace('/upload/', '/upload/f_auto,q_auto,w_1000/');
}
