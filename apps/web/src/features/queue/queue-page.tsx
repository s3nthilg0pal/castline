import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowCounterClockwise,
  CheckCircle,
  Clock,
  Eye,
  Plus,
  Sparkle,
  SpinnerGap,
  Trash,
  WarningCircle,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { getAiQueueMediaUrl, type AiQueueJob, type AiQueueJobStatus } from '@castline/api-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { aiQueueListQueryOptions } from '@/lib/query-options';
import { cn } from '@/lib/utils';

type FilterTab = 'all' | 'needs_review' | 'active' | 'auto_created' | 'completed' | 'failed';

function statusMeta(status: AiQueueJobStatus) {
  switch (status) {
    case 'queued':
      return {
        label: 'Queued',
        className: 'bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border-zinc-500/30',
        icon: Clock,
        spin: false,
      };
    case 'processing':
      return {
        label: 'Processing',
        className: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
        icon: SpinnerGap,
        spin: true,
      };
    case 'needs_review':
      return {
        label: 'Needs review',
        className: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
        icon: WarningCircle,
        spin: false,
      };
    case 'auto_created':
      return {
        label: 'Auto-created',
        className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
        icon: Sparkle,
        spin: false,
      };
    case 'completed':
      return {
        label: 'Completed',
        className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
        icon: CheckCircle,
        spin: false,
      };
    case 'failed':
      return {
        label: 'Failed',
        className: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
        icon: WarningCircle,
        spin: false,
      };
  }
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

function formatJobTitle(job: AiQueueJob): string {
  const ex = job.extracted;
  if (ex) {
    const title = [ex.vehicle_manufacturer, ex.vehicle_model].filter(Boolean).join(' ').trim();
    if (title) return title;
  }
  if (job.created_car_model) return job.created_car_model;
  return job.original_filename || 'Queued car photo';
}

function formatJobSubtitle(job: AiQueueJob): string {
  const ex = job.extracted;
  if (ex) {
    const parts = [ex.diecast_manufacturer, ex.scale, ex.colour, ex.series].filter(Boolean);
    if (parts.length > 0) return parts.join(' · ');
  }
  return job.original_filename ?? '';
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function QueuePage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<FilterTab>('all');
  const statusParam = tab === 'all' ? undefined : tab;
  const query = useQuery(aiQueueListQueryOptions(statusParam));

  const prevAutoCreatedRef = useRef<number | null>(null);
  const counts = query.data?.counts;
  const items = query.data?.items ?? [];

  // Keep My Garage fresh whenever background jobs auto-create cars.
  useEffect(() => {
    if (!counts) return;
    if (prevAutoCreatedRef.current !== null && counts.auto_created > prevAutoCreatedRef.current) {
      void qc.invalidateQueries({ queryKey: queryKeys.cars.all });
      void qc.invalidateQueries({ queryKey: queryKeys.locations.all });
    }
    prevAutoCreatedRef.current = counts.auto_created;
  }, [counts, qc]);

  const retryMutation = useMutation({
    mutationFn: (id: string) => api.aiQueue.retry(id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: queryKeys.aiQueue.all });
      toast.success('Job re-queued');
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.aiQueue.remove(id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: queryKeys.aiQueue.all });
      toast.success('Job removed');
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const activeCount = (counts?.queued ?? 0) + (counts?.processing ?? 0);

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">AI Jobs</h1>
          {counts && counts.total > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
              {activeCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-medium text-sky-700 dark:text-sky-300">
                  <SpinnerGap size={12} className="animate-spin" />
                  {activeCount} active
                </span>
              )}
              {counts.needs_review > 0 && (
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-medium text-amber-800 dark:text-amber-300">
                  {counts.needs_review} needs review
                </span>
              )}
              {counts.auto_created > 0 && <span>{counts.auto_created} auto-created</span>}
            </div>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void qc.invalidateQueries({ queryKey: queryKeys.aiQueue.all })}
          disabled={query.isFetching}
        >
          <ArrowCounterClockwise size={14} className={cn(query.isFetching && 'animate-spin')} />
          Refresh
        </Button>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as FilterTab)}>
        <TabsList className="h-auto flex-wrap justify-start gap-1">
          <TabsTrigger value="all" className="tabular-nums">
            All ({counts?.total ?? 0})
          </TabsTrigger>
          <TabsTrigger value="needs_review" className="tabular-nums">
            Needs Review ({counts?.needs_review ?? 0})
          </TabsTrigger>
          <TabsTrigger value="active" className="tabular-nums">
            In Progress ({activeCount})
          </TabsTrigger>
          <TabsTrigger value="auto_created" className="tabular-nums">
            Auto-Created ({counts?.auto_created ?? 0})
          </TabsTrigger>
          <TabsTrigger value="completed" className="tabular-nums">
            Completed ({counts?.completed ?? 0})
          </TabsTrigger>
          <TabsTrigger value="failed" className="tabular-nums">
            Failed ({counts?.failed ?? 0})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {query.isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Card key={i}>
              <CardContent className="flex items-center gap-4 p-4">
                <Skeleton className="h-16 w-24 shrink-0 rounded-md" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : query.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <WarningCircle size={28} className="text-destructive" />
            <p className="text-sm text-muted-foreground">{(query.error as Error).message}</p>
            <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <Sparkle size={32} weight="duotone" className="text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">
              {tab === 'all' ? 'No AI jobs yet' : `No ${tab.replace('_', ' ')} jobs`}
            </p>
            <p className="max-w-sm text-xs text-muted-foreground">
              Use &ldquo;Identify with AI&rdquo; in Add Car to queue photos in the background.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {items.map((job) => {
            const meta = statusMeta(job.status);
            const StatusIcon = meta.icon;
            const title = formatJobTitle(job);
            const subtitle = formatJobSubtitle(job);
            const canReview = job.status === 'needs_review' || job.status === 'failed';
            const canRetry = job.status === 'needs_review' || job.status === 'failed';
            const hasCar = Boolean(job.created_car_id);

            return (
              <Card key={job.id} className="overflow-hidden">
                <CardContent className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:gap-4">
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    <a
                      href={getAiQueueMediaUrl(job.id, 'original')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="relative block h-16 w-24 shrink-0 overflow-hidden rounded-md border border-border bg-muted"
                      title="Open original photo"
                    >
                      <img
                        src={getAiQueueMediaUrl(job.id, 'thumb')}
                        alt={title}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      {job.image_count > 1 && (
                        <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white tabular-nums">
                          {job.image_count}
                        </span>
                      )}
                    </a>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className={cn('gap-1 text-[11px]', meta.className)}
                        >
                          <StatusIcon
                            size={12}
                            weight={meta.spin ? 'regular' : 'fill'}
                            className={cn(meta.spin && 'animate-spin')}
                          />
                          {meta.label}
                        </Badge>
                        {job.confidence && (
                          <Badge
                            variant="outline"
                            className={cn(
                              'capitalize text-[10px]',
                              confidenceBadgeClass(job.confidence),
                            )}
                          >
                            {job.confidence}
                          </Badge>
                        )}
                        {job.model_used && (
                          <span className="truncate text-[11px] text-muted-foreground">
                            {job.model_used}
                          </span>
                        )}
                      </div>

                      <p className="truncate text-sm font-medium text-foreground">{title}</p>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                        {subtitle && <span className="truncate">{subtitle}</span>}
                        {job.default_location_name && <span>· {job.default_location_name}</span>}
                        <span className="tabular-nums">· {formatTimestamp(job.created_at)}</span>
                        {job.attempts > 1 && (
                          <span className="tabular-nums">
                            · attempt {job.attempts}/{job.max_attempts}
                          </span>
                        )}
                      </div>

                      {job.error_message && (
                        <p
                          className={cn(
                            'text-xs',
                            job.status === 'failed'
                              ? 'text-destructive'
                              : 'text-amber-800 dark:text-amber-300',
                          )}
                        >
                          {job.error_message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
                    {hasCar && job.created_car_id && (
                      <Button size="sm" variant="outline" asChild>
                        <Link to="/cars/$carId" params={{ carId: job.created_car_id }}>
                          <Eye size={14} />
                          View car
                        </Link>
                      </Button>
                    )}

                    {canReview && (
                      <Button size="sm" asChild>
                        <Link to="/cars/new" search={{ queueJobId: job.id }}>
                          <Plus size={14} weight="bold" />
                          Create car
                        </Link>
                      </Button>
                    )}

                    {canRetry && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={retryMutation.isPending}
                        onClick={() => retryMutation.mutate(job.id)}
                        title="Re-run AI identification"
                      >
                        <ArrowCounterClockwise size={14} />
                        Retry
                      </Button>
                    )}

                    <Button
                      size="icon-sm"
                      variant="ghost"
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(job.id)}
                      aria-label={hasCar ? 'Remove job entry' : 'Delete job and photo'}
                      title={
                        hasCar
                          ? 'Remove from history (keeps the created car and photo)'
                          : 'Delete job and staged photo'
                      }
                    >
                      <Trash size={15} />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
