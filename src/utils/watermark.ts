/**
 * Checks whether a listing image URL already has the centered "huta.lk" watermark
 * baked directly into its pixel data.
 */
export function isImagePixelWatermarked(
  listing: { watermarked?: boolean } | null | undefined,
  src?: string | null
): boolean {
  if (!listing?.watermarked || !src) return false;
  return src.startsWith('data:image/') || src.includes('/uploads/');
}

/**
 * Draws a light, centered, professional website watermark ("huta.lk")
 * in the middle of a canvas image so downloaded or saved photos always carry
 * subtle HUTA.lk branding without obstructing the item details.
 */
export function drawHutaWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  if (!ctx || width <= 0 || height <= 0) return;

  const minDim = Math.min(width, height);
  const fontSize = Math.max(13, Math.round(minDim * 0.068));

  ctx.save();

  ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif`;
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${Math.max(1, Math.round(fontSize * 0.08))}px`;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const centerX = width / 2;
  const centerY = height / 2;

  // Subtle soft drop shadow for legibility on light backgrounds
  ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
  ctx.shadowBlur = Math.max(3, Math.round(fontSize * 0.18));
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 1;

  // Thin ultra-light dark stroke so white text remains subtly visible even on bright white areas
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.lineWidth = Math.max(1.2, fontSize * 0.065);
  ctx.lineJoin = 'round';
  ctx.strokeText('huta.lk', centerX, centerY);

  // Light, translucent fill for a refined, professional website watermark
  ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.fillText('huta.lk', centerX, centerY);

  ctx.restore();
}

/**
 * Loads an image URL onto a canvas and applies the centered light "huta.lk" watermark.
 * Returns a JPEG data URL if successful, or null if CORS or decoding prevents canvas export.
 */
export function applyWatermarkToImageUrl(
  src: string,
  quality = 0.88
): Promise<string | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(null);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        drawHutaWatermark(ctx, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl && dataUrl.length > 500 ? dataUrl : null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
