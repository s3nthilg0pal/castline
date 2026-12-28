import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { Printer } from '@phosphor-icons/react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { settingsQueryOptions } from '@/lib/query-options';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface QrLabelDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  shortCode?: string | null;
  urlPath: string;
}

export function QrLabelDialog({
  open,
  onOpenChange,
  title,
  subtitle,
  shortCode,
  urlPath,
}: QrLabelDialogProps) {
  const [svgDataUrl, setSvgDataUrl] = useState<string | null>(null);
  const settings = useQuery(settingsQueryOptions());
  const guestBase = (settings.data?.guestPortalUrl ?? '').trim().replace(/\/+$/, '');
  const isGuestTarget = Boolean(guestBase);
  const origin = guestBase || (typeof window !== 'undefined' ? window.location.origin : '');
  const fullUrl = `${origin}${urlPath}`;

  useEffect(() => {
    if (!open) return;
    let active = true;
    QRCode.toString(fullUrl, {
      type: 'svg',
      margin: 1,
      width: 220,
      color: { dark: '#18181b', light: '#ffffff' },
    })
      .then((svg) => {
        if (!active) return;
        setSvgDataUrl(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
      })
      .catch(() => {
        if (active) setSvgDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [open, fullUrl]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Printable QR Label</DialogTitle>
          <DialogDescription>
            {isGuestTarget
              ? 'Links directly to your public read-only Guest Portal — no private metadata.'
              : 'Contains only the stable Castline URL. Set a Guest Portal URL in Settings to share publicly.'}
          </DialogDescription>
        </DialogHeader>

        <div className="qr-print-area flex w-full min-w-0 flex-col items-center gap-3 overflow-hidden rounded-lg border border-border bg-white p-5 text-center text-zinc-900">
          {isGuestTarget && (
            <Badge
              variant="outline"
              className="border-blue-200 bg-blue-50 text-[#0057b8] text-[10px]"
            >
              Guest Portal QR
            </Badge>
          )}
          {svgDataUrl ? (
            <img src={svgDataUrl} alt={`QR code for ${title}`} className="h-[196px] w-[196px]" />
          ) : (
            <div className="flex h-[196px] w-[196px] items-center justify-center rounded border border-dashed border-zinc-300 text-xs text-zinc-500">
              Generating QR…
            </div>
          )}
          <div className="space-y-0.5">
            <p className="text-sm font-semibold leading-tight text-zinc-900">{title}</p>
            {subtitle && <p className="text-xs text-zinc-600">{subtitle}</p>}
            {shortCode && (
              <p className="pt-1 font-mono text-xs font-semibold tracking-wider text-zinc-700">
                {shortCode}
              </p>
            )}
          </div>
          <p className="w-full break-all font-mono text-[10px] leading-snug text-zinc-400">
            {fullUrl}
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button onClick={() => window.print()}>
            <Printer size={15} />
            Print label
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
