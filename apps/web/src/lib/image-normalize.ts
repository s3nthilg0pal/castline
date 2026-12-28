export interface ImageNormalizeOptions {
  /** Maximum width or height in pixels (longest edge). Omit to keep original dimensions. */
  maxEdge?: number;
  /** JPEG encoding quality in (0, 1]. Defaults to 0.82 when resizing, 0.92 otherwise. */
  quality?: number;
}

const DEFAULT_CAMERA_MAX_EDGE = 1600;
const DEFAULT_RESIZE_QUALITY = 0.82;
const DEFAULT_ORIENT_QUALITY = 0.92;

// Track files already resized/compressed by optimizeCameraImage so upload hooks do not
// re-encode them at higher quality (which would bloat file size again).
const alreadyOptimized = new WeakSet<File>();

export function computeScaledDimensions(
  width: number,
  height: number,
  maxEdge?: number,
): { width: number; height: number; scaled: boolean } {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  if (!maxEdge || maxEdge <= 0) {
    return { width: safeW, height: safeH, scaled: false };
  }
  const longest = Math.max(safeW, safeH);
  if (longest <= maxEdge) {
    return { width: safeW, height: safeH, scaled: false };
  }
  const ratio = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(safeW * ratio)),
    height: Math.max(1, Math.round(safeH * ratio)),
    scaled: true,
  };
}

function toJpegFileName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'photo.jpg';
  if (/\.jpe?g$/i.test(trimmed)) return trimmed;
  const dot = trimmed.lastIndexOf('.');
  if (dot > 0) return `${trimmed.slice(0, dot)}.jpg`;
  return `${trimmed}.jpg`;
}

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

async function decodeImageToSource(file: File): Promise<DecodedImage | null> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to HTMLImageElement decoder below
    }
  }

  if (typeof Image === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return null;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image'));
      el.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch {
    URL.revokeObjectURL(objectUrl);
    return null;
  }
}

async function encodeResizedJpeg(
  file: File,
  maxEdge: number | undefined,
  quality: number,
  alwaysMarkOptimized: boolean,
): Promise<File> {
  if (typeof document === 'undefined') return file;

  const decoded = await decodeImageToSource(file);
  if (!decoded) return file;

  try {
    const { width, height, scaled } = computeScaledDimensions(
      decoded.width,
      decoded.height,
      maxEdge,
    );
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(decoded.source, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality),
    );
    if (!blob) return file;

    // Avoid bloating an already-small JPEG when no downscaling occurred.
    if (!scaled && file.type === 'image/jpeg' && blob.size >= file.size) {
      if (alwaysMarkOptimized) alreadyOptimized.add(file);
      return file;
    }

    const out = new File([blob], toJpegFileName(file.name), {
      type: 'image/jpeg',
      lastModified: file.lastModified,
    });
    if (alwaysMarkOptimized) alreadyOptimized.add(out);
    return out;
  } catch {
    return file;
  } finally {
    decoded.cleanup();
  }
}

/**
 * Resizes and compresses mobile camera captures client-side (default max 1600px JPEG @ 0.82)
 * with EXIF orientation baked in, reducing typical 4-10 MB photos to ~180-350 KB.
 */
export async function optimizeCameraImage(
  file: File,
  opts: ImageNormalizeOptions = {},
): Promise<File> {
  const maxEdge = opts.maxEdge ?? DEFAULT_CAMERA_MAX_EDGE;
  const quality = opts.quality ?? DEFAULT_RESIZE_QUALITY;
  return encodeResizedJpeg(file, maxEdge, quality, true);
}

/**
 * Normalizes EXIF orientation for JPEG uploads in browsers where createImageBitmap
 * supports imageOrientation: 'from-image', compensating for Blood's pkg/image not
 * applying EXIF rotation metadata automatically.
 *
 * When `opts.maxEdge` is provided (e.g. 1280 for AI identification), JPEG/PNG/WebP
 * images are also downscaled and compressed to JPEG.
 */
export async function normalizeImageForUpload(
  file: File,
  opts: ImageNormalizeOptions = {},
): Promise<File> {
  if (!opts.maxEdge && alreadyOptimized.has(file)) {
    return file;
  }
  if (!opts.maxEdge) {
    if (file.type !== 'image/jpeg') return file;
    return encodeResizedJpeg(file, undefined, opts.quality ?? DEFAULT_ORIENT_QUALITY, false);
  }
  const quality = opts.quality ?? DEFAULT_RESIZE_QUALITY;
  return encodeResizedJpeg(file, opts.maxEdge, quality, false);
}
