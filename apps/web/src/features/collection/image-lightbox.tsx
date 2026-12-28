import { useEffect } from 'react';
import { CaretLeft, CaretRight, X } from '@phosphor-icons/react';
import type { CarImage } from '@castline/api-client';
import { getCarImageUrl } from '@castline/api-client';

export interface ImageLightboxProps {
  images: CarImage[];
  index: number | null;
  onIndexChange: (next: number | null) => void;
  title: string;
}

export function ImageLightbox({ images, index, onIndexChange, title }: ImageLightboxProps) {
  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onIndexChange(null);
      if (e.key === 'ArrowRight' && images.length > 1) {
        onIndexChange((index + 1) % images.length);
      }
      if (e.key === 'ArrowLeft' && images.length > 1) {
        onIndexChange((index - 1 + images.length) % images.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, images.length, onIndexChange]);

  if (index === null || !images[index]) return null;
  const img = images[index];

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/92 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} full-screen photo`}
      onClick={() => onIndexChange(null)}
    >
      <button
        type="button"
        aria-label="Close viewer"
        onClick={() => onIndexChange(null)}
        className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 cursor-pointer"
      >
        <X size={20} />
      </button>

      {images.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous photo"
            onClick={(e) => {
              e.stopPropagation();
              onIndexChange((index - 1 + images.length) % images.length);
            }}
            className="absolute left-4 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20 cursor-pointer"
          >
            <CaretLeft size={22} />
          </button>
          <button
            type="button"
            aria-label="Next photo"
            onClick={(e) => {
              e.stopPropagation();
              onIndexChange((index + 1) % images.length);
            }}
            className="absolute right-4 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20 cursor-pointer"
          >
            <CaretRight size={22} />
          </button>
        </>
      )}

      <img
        src={getCarImageUrl(img.id, 'original')}
        alt={title}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] max-w-[92vw] rounded-md object-contain shadow-2xl"
      />

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs font-medium tabular-nums text-white/90">
        {index + 1} / {images.length}
        {img.width && img.height ? ` · ${img.width}×${img.height}` : ''}
      </div>
    </div>
  );
}
