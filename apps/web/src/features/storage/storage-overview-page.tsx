import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  Archive,
  ArrowsOutCardinal,
  CaretDown,
  CaretRight,
  Folder,
  FolderOpen,
  GridFour,
  Plus,
  QrCode,
  TreeStructure,
} from '@phosphor-icons/react';
import type { LocationSummary } from '@castline/api-client';
import { getLocationImageUrl } from '@castline/api-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { locationsQueryOptions, locationStatsQueryOptions } from '@/lib/query-options';
import { cn } from '@/lib/utils';
import { LocationFormDialog } from './location-form-dialog';
import { MoveLocationDialog } from './move-location-dialog';
import { QrLabelDialog } from './qr-label-dialog';
import { QrScannerDialog } from './qr-scanner-dialog';
import { buildLocationTree, formatLocationType, type LocationTreeNode } from './storage-utils';

export function StorageOverviewPage() {
  const locationsQuery = useQuery(locationsQueryOptions());
  const statsQuery = useQuery(locationStatsQueryOptions());
  const locations = locationsQuery.data ?? [];
  const stats = statsQuery.data;

  const [viewMode, setViewMode] = useState<'tree' | 'cards'>('tree');
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [createOpen, setCreateOpen] = useState(false);
  const [createParentId, setCreateParentId] = useState<string | null>(null);
  const [movingLocation, setMovingLocation] = useState<LocationSummary | null>(null);
  const [qrTarget, setQrTarget] = useState<LocationSummary | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  const tree = useMemo(() => buildLocationTree(locations), [locations]);
  const parentNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of locations) map.set(l.id, l.name);
    return map;
  }, [locations]);

  const toggleCollapse = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  function renderTreeNode(node: LocationTreeNode) {
    const loc = node.location;
    const hasChildren = node.children.length > 0;
    const isCollapsed = collapsed.has(loc.id);
    const capacityPct =
      loc.capacity && loc.capacity > 0
        ? Math.min(100, Math.round((loc.car_count / loc.capacity) * 100))
        : null;

    return (
      <div key={loc.id}>
        <div
          className="group flex flex-wrap items-center gap-2 border-b border-border/60 px-3 py-2.5 transition-colors hover:bg-muted/40"
          style={{ paddingLeft: `${12 + node.depth * 22}px` }}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={() => toggleCollapse(loc.id)}
              aria-label={isCollapsed ? `Expand ${loc.name}` : `Collapse ${loc.name}`}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-accent cursor-pointer"
            >
              {isCollapsed ? (
                <CaretRight size={13} weight="bold" />
              ) : (
                <CaretDown size={13} weight="bold" />
              )}
            </button>
          ) : (
            <span className="h-6 w-6 shrink-0" />
          )}

          {hasChildren && !isCollapsed ? (
            <FolderOpen size={17} weight="duotone" className="shrink-0 text-muted-foreground" />
          ) : (
            <Folder size={17} weight="duotone" className="shrink-0 text-muted-foreground" />
          )}

          <Link
            to="/storage/$locationId"
            params={{ locationId: loc.id }}
            className="flex min-w-0 flex-1 items-center gap-2"
          >
            <span className="truncate text-sm font-medium text-foreground hover:underline underline-offset-4">
              {loc.name}
            </span>
            <Badge variant="outline" className="hidden text-[10px] capitalize sm:inline-flex">
              {formatLocationType(loc.location_type)}
            </Badge>
          </Link>

          <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground tabular-nums">
            <span title="Cars stored directly here">{loc.car_count} direct</span>
            {loc.total_car_count !== loc.car_count && (
              <span className="font-medium text-foreground" title="Total including sub-locations">
                {loc.total_car_count} total
              </span>
            )}
            {loc.capacity !== null && loc.capacity !== undefined && (
              <div
                className="hidden items-center gap-1.5 sm:flex"
                title={`Capacity ${loc.car_count} / ${loc.capacity}`}
              >
                <div className="h-1.5 w-14 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      (capacityPct ?? 0) >= 100 ? 'bg-amber-500' : 'bg-foreground/70',
                    )}
                    style={{ width: `${capacityPct ?? 0}%` }}
                  />
                </div>
                <span className="text-[11px]">
                  {loc.car_count}/{loc.capacity}
                </span>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              size="icon-sm"
              className="h-7 w-7"
              title="Add child location"
              aria-label={`Add child inside ${loc.name}`}
              onClick={() => {
                setCreateParentId(loc.id);
                setCreateOpen(true);
              }}
            >
              <Plus size={13} />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="h-7 w-7"
              title="Move location"
              aria-label={`Move ${loc.name}`}
              onClick={() => setMovingLocation(loc)}
            >
              <ArrowsOutCardinal size={13} />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="h-7 w-7"
              title="QR label"
              aria-label={`QR label for ${loc.name}`}
              onClick={() => setQrTarget(loc)}
            >
              <QrCode size={13} />
            </Button>
          </div>
        </div>

        {hasChildren && !isCollapsed && node.children.map((ch) => renderTreeNode(ch))}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Storage</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track rooms, display cabinets, shelves, and storage boxes across your collection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setScannerOpen(true)}>
            <QrCode size={15} />
            Scan / Lookup
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setCreateParentId(null);
              setCreateOpen(true);
            }}
          >
            <Plus size={15} weight="bold" />
            New location
          </Button>
        </div>
      </header>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">Locations</p>
              <p className="mt-0.5 text-2xl font-semibold tabular-nums">
                {stats?.total_locations ?? locations.length}
              </p>
            </div>
            <Archive size={24} weight="duotone" className="text-muted-foreground/70" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">Assigned cars</p>
              <p className="mt-0.5 text-2xl font-semibold tabular-nums">
                {stats?.assigned_cars ?? '—'}
              </p>
            </div>
            <TreeStructure size={24} weight="duotone" className="text-muted-foreground/70" />
          </CardContent>
        </Card>
        <Link to="/" search={{ unassigned: true }}>
          <Card className="transition-colors hover:border-foreground/30">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs text-muted-foreground">Unassigned cars</p>
                <p className="mt-0.5 text-2xl font-semibold tabular-nums">
                  {stats?.unassigned_cars ?? '—'}
                </p>
              </div>
              <span className="text-xs font-medium text-muted-foreground underline underline-offset-4">
                Browse →
              </span>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* View Switcher */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {locations.length} {locations.length === 1 ? 'location' : 'locations'}
        </p>
        <ToggleGroup
          type="single"
          value={viewMode}
          onValueChange={(v) => {
            if (v === 'tree' || v === 'cards') setViewMode(v);
          }}
          aria-label="Storage view mode"
        >
          <ToggleGroupItem value="tree" aria-label="Tree view" title="Tree view">
            <TreeStructure size={14} className="mr-1.5" />
            Tree
          </ToggleGroupItem>
          <ToggleGroupItem value="cards" aria-label="Card view" title="Card view">
            <GridFour size={14} className="mr-1.5" />
            Cards
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {locationsQuery.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      ) : locations.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
          <Archive size={48} weight="duotone" className="text-muted-foreground/60" />
          <h2 className="mt-3 text-base font-semibold tracking-tight">No storage locations yet</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Create rooms, cabinets, shelves, or boxes to track where every car lives.
          </p>
          <Button
            size="sm"
            className="mt-5"
            onClick={() => {
              setCreateParentId(null);
              setCreateOpen(true);
            }}
          >
            <Plus size={15} weight="bold" />
            Create first location
          </Button>
        </div>
      ) : viewMode === 'tree' ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {tree.map((node) => renderTreeNode(node))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {locations.map((loc) => {
            const thumbUrl = loc.primary_image_id
              ? getLocationImageUrl(loc.primary_image_id, 'thumb')
              : null;
            const parentName = loc.parent_id ? parentNameMap.get(loc.parent_id) : null;
            return (
              <Link
                key={loc.id}
                to="/storage/$locationId"
                params={{ locationId: loc.id }}
                className="group overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-foreground/25"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={loc.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted-foreground/50">
                      <Archive size={40} weight="duotone" />
                    </div>
                  )}
                  <Badge
                    variant="secondary"
                    className="absolute left-2 top-2 capitalize bg-background/90 backdrop-blur-[2px]"
                  >
                    {formatLocationType(loc.location_type)}
                  </Badge>
                </div>
                <div className="space-y-1.5 p-3.5">
                  <h2 className="truncate text-sm font-semibold tracking-tight">{loc.name}</h2>
                  {parentName && (
                    <p className="truncate text-xs text-muted-foreground">Inside {parentName}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground tabular-nums">
                    <span>{loc.car_count} direct</span>
                    {loc.total_car_count !== loc.car_count && (
                      <span className="font-medium text-foreground">
                        {loc.total_car_count} total
                      </span>
                    )}
                    {loc.capacity !== null && loc.capacity !== undefined && (
                      <Badge variant="outline" className="ml-auto text-[10px] tabular-nums">
                        {loc.car_count}/{loc.capacity}
                      </Badge>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <LocationFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        locations={locations}
        defaultParentId={createParentId}
      />

      <MoveLocationDialog
        open={Boolean(movingLocation)}
        onOpenChange={(o) => !o && setMovingLocation(null)}
        locations={locations}
        movingLocation={movingLocation}
      />

      <QrLabelDialog
        open={Boolean(qrTarget)}
        onOpenChange={(o) => !o && setQrTarget(null)}
        title={qrTarget?.name ?? ''}
        subtitle={qrTarget ? formatLocationType(qrTarget.location_type) : undefined}
        shortCode={qrTarget?.short_code}
        urlPath={qrTarget ? `/storage/${qrTarget.id}` : '/storage'}
      />

      <QrScannerDialog open={scannerOpen} onOpenChange={setScannerOpen} />
    </div>
  );
}
