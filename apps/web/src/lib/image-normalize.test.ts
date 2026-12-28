// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import {
  computeScaledDimensions,
  normalizeImageForUpload,
  optimizeCameraImage,
} from './image-normalize';

describe('computeScaledDimensions', () => {
  it('downscales landscape photos while preserving aspect ratio', () => {
    expect(computeScaledDimensions(4032, 3024, 1600)).toEqual({
      width: 1600,
      height: 1200,
      scaled: true,
    });
  });

  it('downscales portrait photos while preserving aspect ratio', () => {
    expect(computeScaledDimensions(3024, 4032, 1600)).toEqual({
      width: 1200,
      height: 1600,
      scaled: true,
    });
  });

  it('does not upscale smaller photos', () => {
    expect(computeScaledDimensions(800, 600, 1600)).toEqual({
      width: 800,
      height: 600,
      scaled: false,
    });
  });
});

describe('optimizeCameraImage', () => {
  const originalCreateImageBitmap = globalThis.createImageBitmap;
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  const originalToBlob = HTMLCanvasElement.prototype.toBlob;

  afterEach(() => {
    globalThis.createImageBitmap = originalCreateImageBitmap;
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    HTMLCanvasElement.prototype.toBlob = originalToBlob;
    vi.restoreAllMocks();
  });

  it('resizes camera captures to max 1600px JPEG with .jpg extension and skips re-encoding on upload', async () => {
    const drawImage = vi.fn();
    const close = vi.fn();
    let capturedWidth = 0;
    let capturedHeight = 0;
    let capturedQuality: number | undefined;

    globalThis.createImageBitmap = vi.fn().mockResolvedValue({
      width: 4032,
      height: 3024,
      close,
    });

    HTMLCanvasElement.prototype.getContext = vi.fn().mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      capturedWidth = this.width;
      capturedHeight = this.height;
      return {
        imageSmoothingEnabled: false,
        imageSmoothingQuality: 'low',
        drawImage,
      } as unknown as CanvasRenderingContext2D;
    });

    HTMLCanvasElement.prototype.toBlob = vi.fn().mockImplementation(function (
      cb: BlobCallback,
      type?: string,
      quality?: number,
    ) {
      capturedQuality = quality;
      cb(new Blob(['compressed-jpeg'], { type: type ?? 'image/jpeg' }));
    });

    const input = new File([new Uint8Array(4096)], 'IMG_1234.HEIC', { type: 'image/heic' });
    const optimized = await optimizeCameraImage(input, { maxEdge: 1600, quality: 0.82 });

    expect(optimized.name).toBe('IMG_1234.jpg');
    expect(optimized.type).toBe('image/jpeg');
    expect(capturedWidth).toBe(1600);
    expect(capturedHeight).toBe(1200);
    expect(capturedQuality).toBe(0.82);
    expect(drawImage).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);

    // Calling normalizeImageForUpload without maxEdge skips re-encoding an already-optimized file.
    const secondPass = await normalizeImageForUpload(optimized);
    expect(secondPass).toBe(optimized);
    expect(drawImage).toHaveBeenCalledTimes(1);
  });
});
