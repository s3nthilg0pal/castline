import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowSquareOut, Plus, Sparkle, X } from '@phosphor-icons/react';
import { toast } from 'sonner';
import type { CarIdentifyResponse } from '@castline/api-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { aiStatusQueryOptions } from '@/lib/query-options';
import { normalizeImageForUpload } from '@/lib/image-normalize';
import { getWikiLabelForUrl } from '@/lib/wiki';
import { cn } from '@/lib/utils';

export interface UnmatchedAiItem {
  key: string;
  kind: string;
  label: string;
  onCreate: () => Promise<void>;
}

export interface AiIdentifyBarProps {
  files: File[];
  disabled?: boolean;
  defaultLocationId?: string;
  isPublic?: boolean;
  onQueued?: () => void;
  onApply?: (result: CarIdentifyResponse) => void;
  unmatchedItems?: UnmatchedAiItem[];
  lastResult?: CarIdentifyResponse | null;
  onDismissResult?: () => void;
}

function confidenceBadgeClass(confidence?: string | null): string {
  if (confidence === 'high') {
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
  }
  if (confidence === 'low') {
    return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
  }
  return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
}

export function AiIdentifyBar({
  files,
  disabled,
  defaultLocationId,
  isPublic = true,
  onQueued,
  unmatchedItems = [],
  lastResult,
  onDismissResult,
}: AiIdentifyBarProps) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const aiStatus = useQuery(aiStatusQueryOptions());
  const [queueing, setQueueing] = useState(false);
  const [creatingKey, setCreatingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (files.length === 0) return null;

  const isEnabled = aiStatus.data?.enabled === true;

  const handleQueue = async () => {
    if (files.length === 0) return;
    setQueueing(true);
    setError(null);
    try {
      const normalizedItems: Array<{ file: Blob; filename: string }> = [];
      for (const file of files) {
        const normalized = await normalizeImageForUpload(file);
        normalizedItems.push({ file: normalized, filename: file.name });
      }
      await api.aiQueue.enqueue(normalizedItems, {
        defaultLocationId,
        isPublic,
      });
      await qc.invalidateQueries({ queryKey: queryKeys.aiQueue.all });
      toast.success(
        files.length === 1
          ? 'Queued photo for AI — high confidence auto-creates'
          : `Queued 1 car (${files.length} photos) for AI — high confidence auto-creates`,
        {
          action: {
            label: 'View jobs',
            onClick: () => {
              void navigate({ to: '/queue' });
            },
          },
        },
      );
      onQueued?.();
    } catch (err) {
      const msg = (err as Error).message || 'Failed to queue photo for AI.';
      setError(msg);
      toast.error(msg);
    } finally {
      setQueueing(false);
    }
  };

  const handleCreate = async (item: UnmatchedAiItem) => {
    setCreatingKey(item.key);
    try {
      await item.onCreate();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setCreatingKey(null);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <Sparkle
            size={15}
            weight={isEnabled ? 'fill' : 'duotone'}
            className={cn('shrink-0', isEnabled ? 'text-foreground' : 'text-muted-foreground/70')}
          />
          <span className="truncate">
            {queueing
              ? files.length === 1
                ? 'Queueing photo for AI…'
                : `Queueing ${files.length} photos for AI…`
              : isEnabled
                ? `Queue ${files.length === 1 ? (files[0]?.name ?? 'photo') : `${files.length} photos`} for AI${aiStatus.data?.model ? ` (${aiStatus.data.model})` : ''}`
                : 'AI identification not configured — configure a provider in Settings'}
          </span>
        </div>

        <Button
          type="button"
          size="sm"
          variant={isEnabled ? 'default' : 'outline'}
          disabled={disabled || queueing || !isEnabled}
          onClick={() => void handleQueue()}
          title={
            isEnabled
              ? 'Queue photo(s) for background AI identification. High confidence creates the car automatically; otherwise review in AI Jobs.'
              : 'Configure an AI provider in Settings to enable photo identification'
          }
        >
          <Sparkle size={14} weight={queueing ? 'regular' : 'fill'} />
          {queueing ? 'Queueing…' : 'Identify with AI'}
        </Button>
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}

      {lastResult && (
        <div className="space-y-2 rounded-lg border border-border bg-card p-3 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-foreground">Prefilled from photo</span>
              {lastResult.confidence && (
                <Badge
                  variant="outline"
                  className={cn(
                    'capitalize text-[10px]',
                    confidenceBadgeClass(lastResult.confidence),
                  )}
                >
                  {lastResult.confidence} confidence
                </Badge>
              )}
              <span className="text-muted-foreground">— review before saving</span>
            </div>
            {onDismissResult && (
              <button
                type="button"
                aria-label="Dismiss AI summary"
                onClick={onDismissResult}
                className="rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <p className="text-muted-foreground">
            {[
              lastResult.vehicle_manufacturer,
              lastResult.vehicle_model,
              lastResult.diecast_manufacturer,
              lastResult.scale,
              lastResult.colour,
            ]
              .filter(Boolean)
              .join(' · ') || 'No clear details detected — fill fields manually.'}
          </p>

          {lastResult.wiki_url && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
              <a
                href={lastResult.wiki_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4 hover:text-primary/80"
              >
                <ArrowSquareOut size={13} className="shrink-0" />
                {getWikiLabelForUrl(lastResult.wiki_url) ?? 'Wiki'}:{' '}
                {lastResult.wiki_title ?? 'View page'}
              </a>
              <span className="text-[11px] text-muted-foreground">· added to references</span>
            </div>
          )}

          {unmatchedItems.length > 0 && (
            <div className="space-y-1.5 border-t border-border/60 pt-2">
              <p className="text-[11px] font-medium text-muted-foreground">
                Not in your reference lists yet — add in one click:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {unmatchedItems.map((item) => (
                  <Button
                    key={item.key}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-[11px]"
                    disabled={creatingKey === item.key}
                    onClick={() => void handleCreate(item)}
                  >
                    <Plus size={12} weight="bold" />
                    Add {item.kind}: {item.label}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
