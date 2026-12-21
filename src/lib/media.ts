import { useEffect, useState } from 'react';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType, safeId } from './firebase';

export type MediaKind =
  | 'avatar'
  | 'cover'
  | 'farm'
  | 'product'
  | 'delivery_proof'
  | 'community'
  | 'crop_check';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const mediaCache = new Map<string, string>();

export async function compressImageFile(
  file: File,
  maxDim = 960,
  quality = 0.76
): Promise<{ dataUrl: string; mimeType: 'image/jpeg' | 'image/webp' | 'image/png' }> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('Only JPEG, PNG, or WebP images are supported.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Please choose an image smaller than 10 MB.');
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to process image in this browser.');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let currentQuality = quality;
  let dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
  while (dataUrl.length > 320_000 && currentQuality > 0.35) {
    currentQuality -= 0.1;
    dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
  }
  if (dataUrl.length > 345_000) {
    throw new Error('Image is still too detailed to store. Please pick a simpler or smaller photo.');
  }

  return { dataUrl, mimeType: 'image/jpeg' };
}

export async function uploadMediaAsset(
  ownerId: string,
  file: File,
  kind: MediaKind,
  caption = '',
  onProgress?: (pct: number) => void
): Promise<string> {
  if (!auth.currentUser || auth.currentUser.uid !== ownerId) {
    throw new Error('Please sign in to upload photos.');
  }
  onProgress?.(15);
  const { dataUrl, mimeType } = await compressImageFile(file);
  onProgress?.(55);
  const mediaId = safeId('med');
  try {
    onProgress?.(75);
    await setDoc(doc(db, 'media', mediaId), {
      ownerId: auth.currentUser.uid,
      kind,
      mimeType,
      dataUrl,
      caption: caption.trim().slice(0, 200),
      createdAt: serverTimestamp(),
    });
    mediaCache.set(mediaId, dataUrl);
    onProgress?.(100);
    return mediaId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `media/${mediaId}`);
  }
}

export async function deleteMediaAsset(mediaId: string): Promise<void> {
  if (!mediaId) return;
  try {
    await deleteDoc(doc(db, 'media', mediaId));
    mediaCache.delete(mediaId);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `media/${mediaId}`);
  }
}

export function useMediaUrl(mediaId?: string | null): string | null {
  const [url, setUrl] = useState<string | null>(() =>
    mediaId ? mediaCache.get(mediaId) ?? null : null
  );

  useEffect(() => {
    if (!mediaId) {
      setUrl(null);
      return;
    }
    const cached = mediaCache.get(mediaId);
    if (cached) {
      setUrl(cached);
      return;
    }
    let active = true;
    getDoc(doc(db, 'media', mediaId))
      .then((snap) => {
        if (!active) return;
        if (snap.exists()) {
          const data = snap.data();
          if (typeof data.dataUrl === 'string') {
            mediaCache.set(mediaId, data.dataUrl);
            setUrl(data.dataUrl);
          }
        }
      })
      .catch(() => {
        // Ignore missing media lookups quietly
      });
    return () => {
      active = false;
    };
  }, [mediaId]);

  return url;
}
