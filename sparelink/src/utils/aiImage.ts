export interface InlineImage {
  mimeType: 'image/jpeg';
  data: string; // base64, no data: prefix
  label: string;
}

/**
 * Loads an image from a data URL or same-origin URL, scales it so the longest
 * side is at most `maxSide`, and returns compact base64 JPEG ready for the AI routes.
 */
export function prepareImageForAI(
  src: string,
  label: string,
  maxSide = 1280,
  quality = 0.82,
): Promise<InlineImage> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const url = canvas.toDataURL('image/jpeg', quality);
        resolve({ mimeType: 'image/jpeg', data: url.slice(url.indexOf(',') + 1), label });
      } catch (e) {
        reject(e instanceof Error ? e : new Error('Could not process image'));
      }
    };
    img.onerror = () => reject(new Error(`Could not load image "${label}".`));
    img.src = src;
  });
}
