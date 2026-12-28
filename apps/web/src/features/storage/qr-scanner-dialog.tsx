import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Camera, MagnifyingGlass, QrCode, WarningCircle } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { api } from '@/lib/api';
import { extractCastlinePath } from './storage-utils';

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<Array<{ rawValue: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
  }
}

export interface QrScannerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function QrScannerDialog({ open, onOpenChange }: QrScannerDialogProps) {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraNote, setCameraNote] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const navigateToValue = useCallback(
    async (raw: string) => {
      const value = raw.trim();
      if (!value) return;
      setLookupError(null);

      const directPath = extractCastlinePath(value);
      if (directPath) {
        stopCamera();
        onOpenChange(false);
        const carMatch = directPath.match(/^\/cars\/([^/]+)$/);
        if (carMatch?.[1]) {
          void navigate({ to: '/cars/$carId', params: { carId: carMatch[1] } });
          return;
        }
        const locMatch = directPath.match(/^\/storage\/([^/]+)$/);
        if (locMatch?.[1]) {
          void navigate({ to: '/storage/$locationId', params: { locationId: locMatch[1] } });
          return;
        }
      }

      setLookingUp(true);
      try {
        const result = await api.lookup.resolve(value);
        stopCamera();
        onOpenChange(false);
        if (result.kind === 'car') {
          void navigate({ to: '/cars/$carId', params: { carId: result.id } });
        } else {
          void navigate({ to: '/storage/$locationId', params: { locationId: result.id } });
        }
      } catch (err) {
        setLookupError((err as Error).message || 'No matching car or storage location found.');
      } finally {
        setLookingUp(false);
      }
    },
    [navigate, onOpenChange, stopCamera],
  );

  useEffect(() => {
    if (!open) {
      stopCamera();
      setCameraNote(null);
      setLookupError(null);
      setManualCode('');
      return;
    }
  }, [open, stopCamera]);

  const startCamera = async () => {
    setCameraNote(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraNote(
        'Camera access is not available in this browser. Use your phone camera app or enter a code below.',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      if (typeof window !== 'undefined' && window.BarcodeDetector) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const tick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            const first = codes[0]?.rawValue;
            if (first) {
              await navigateToValue(first);
              return;
            }
          } catch {
            // Keep scanning
          }
          if (streamRef.current) {
            setTimeout(() => void tick(), 350);
          }
        };
        void tick();
      } else {
        setCameraNote(
          'Live QR decoding is not supported by this browser. Use your device camera app or type the short code below.',
        );
      }
    } catch {
      setCameraNote(
        'Camera permission denied or no camera available. You can enter a short code or URL manually below.',
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode size={18} />
            Scan QR or Lookup Code
          </DialogTitle>
          <DialogDescription>
            Scan a Castline label with your camera or enter a short code (e.g. CAR-0001 or
            LOC-0001).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="overflow-hidden rounded-lg border border-border bg-muted">
            {cameraActive ? (
              <video
                ref={videoRef}
                muted
                playsInline
                className="aspect-video w-full object-cover"
              />
            ) : (
              <div className="flex aspect-video flex-col items-center justify-center gap-2 p-4 text-center">
                <Camera size={28} weight="duotone" className="text-muted-foreground/70" />
                <Button variant="outline" size="sm" onClick={() => void startCamera()}>
                  Start camera scanner
                </Button>
              </div>
            )}
          </div>

          {cameraNote && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-900 dark:text-amber-200">
              <WarningCircle size={15} weight="fill" className="mt-0.5 shrink-0" />
              <span>{cameraNote}</span>
            </div>
          )}

          <form
            className="space-y-2 border-t border-border pt-4"
            onSubmit={(e) => {
              e.preventDefault();
              void navigateToValue(manualCode);
            }}
          >
            <Label htmlFor="qr-manual-code">Short code, UUID, or Castline URL</Label>
            <div className="flex gap-2">
              <Input
                id="qr-manual-code"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="CAR-0001, LOC-0001, or URL"
              />
              <Button type="submit" disabled={!manualCode.trim() || lookingUp}>
                <MagnifyingGlass size={15} />
                {lookingUp ? 'Finding…' : 'Open'}
              </Button>
            </div>
            {lookupError && <p className="text-xs text-destructive">{lookupError}</p>}
          </form>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
