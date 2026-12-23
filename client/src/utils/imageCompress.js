const MAX_RAW_BYTES = 20 * 1024 * 1024; // 20 MB sanity guard before browser decode
const TARGET_MAX_BYTES = 1.6 * 1024 * 1024; // Stay comfortably under backend 2 MB cap

export function canvasToFile(canvas, filename = 'book-cover.jpg', quality = 0.85) {
  return new Promise((resolve, reject) => {
    if (!canvas || typeof canvas.toBlob !== 'function') {
      return reject(new Error('Canvas export is unavailable in this browser.'));
    }
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          return reject(new Error('Could not process image frame.'));
        }
        resolve(new File([blob], filename, { type: 'image/jpeg' }));
      },
      'image/jpeg',
      quality
    );
  });
}

/**
 * Resizes and compresses large camera/gallery photos in-browser so mobile shots
 * (often 4–12 MB) stay crisp and safely under the 2 MB upload limit.
 */
export async function compressImageFile(
  file,
  { maxDimension = 1280, maxBytes = TARGET_MAX_BYTES } = {}
) {
  if (!file) return null;
  if (file.size > MAX_RAW_BYTES) {
    throw new Error('Selected image is too large (max 20 MB raw size).');
  }

  // Already small enough and supported format — keep original bytes (also preserves JSDOM tests)
  if (file.size <= maxBytes && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return file;
  }

  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') {
    if (file.size <= 2 * 1024 * 1024) return file;
    throw new Error('Cover image must be 2 MB or smaller.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image file.'));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width || maxDimension;
    const srcH = img.naturalHeight || img.height || maxDimension;
    const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
    let targetW = Math.max(1, Math.round(srcW * scale));
    let targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      if (file.size <= 2 * 1024 * 1024) return file;
      throw new Error('Image compression is unavailable in this browser.');
    }

    const baseName = (file.name || 'book-cover').replace(/\.[^.]+$/, '') + '.jpg';
    const qualities = [0.85, 0.72, 0.58];

    for (const q of qualities) {
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const compressed = await canvasToFile(canvas, baseName, q);
      if (compressed.size <= maxBytes) {
        return compressed;
      }
      targetW = Math.max(320, Math.round(targetW * 0.8));
      targetH = Math.max(320, Math.round(targetH * 0.8));
    }

    const finalFile = await canvasToFile(canvas, baseName, 0.5);
    if (finalFile.size > 2 * 1024 * 1024) {
      throw new Error('Could not compress image under 2 MB. Try cropping closer to the cover.');
    }
    return finalFile;
  } finally {
    URL.revokeObjectURL?.(objectUrl);
  }
}
