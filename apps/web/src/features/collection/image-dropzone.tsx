import { useRef, useState } from 'react';
import { Camera, UploadSimple, X } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { cn, formatBytes } from '@/lib/utils';

export interface ImageDropzoneProps {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
  progress?: Record<string, number>;
  compact?: boolean;
}

export function ImageDropzone({
  files,
  onChange,
  disabled,
  progress,
  compact,
}: ImageDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const appendFiles = (list: FileList | null) => {
    if (!list) return;
    const valid = Array.from(list).filter(
      (f) =>
        ['image/jpeg', 'image/png', 'image/webp'].includes(f.type) ||
        /\.(jpe?g|png|webp)$/i.test(f.name),
    );
    if (valid.length > 0) {
      onChange([...files, ...valid]);
    }
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) appendFiles(e.dataTransfer.files);
        }}
        className={cn(
          'flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/35 text-center transition-colors',
          compact ? 'px-4 py-4' : 'px-6 py-7',
          dragging && 'border-foreground bg-accent',
          disabled && 'opacity-60 pointer-events-none',
        )}
      >
        <UploadSimple size={compact ? 22 : 28} weight="duotone" className="text-muted-foreground" />
        <p className="mt-2 text-sm font-medium text-foreground">Drop photos here or choose files</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          PNG, JPEG, or WebP · originals preserved
        </p>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => inputRef.current?.click()}
          >
            <UploadSimple size={14} />
            Browse
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => cameraRef.current?.click()}
          >
            <Camera size={14} />
            Camera
          </Button>
        </div>

        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            appendFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            appendFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {files.length > 0 && (
        <ul className="space-y-1.5">
          {files.map((file, idx) => {
            const key = `${file.name}-${idx}`;
            const pct = progress?.[key];
            return (
              <li
                key={key}
                className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{file.name}</p>
                  <p className="text-muted-foreground tabular-nums">{formatBytes(file.size)}</p>
                  {typeof pct === 'number' && (
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full bg-primary transition-all duration-150"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  disabled={disabled}
                  onClick={() => onChange(files.filter((_, i) => i !== idx))}
                  className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
                >
                  <X size={13} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
