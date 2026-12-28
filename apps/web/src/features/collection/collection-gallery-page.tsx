import { useEffect, useMemo, useRef, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import {
  BookmarkSimple,
  CarProfile,
  CheckSquare,
  FolderSimple,
  Funnel,
  GridFour,
  Heart,
  ListBullets,
  MagnifyingGlass,
  Plus,
  Rectangle,
  SquaresFour,
  Table as TableIcon,
  X,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import {
  carsInfiniteQueryOptions,
  carsListQueryOptions,
  settingsQueryOptions,
} from '@/lib/query-options';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { cn } from '@/lib/utils';
import type { CollectionSearch } from './car-schema';
import { SORT_OPTIONS } from './car-schema';
import { CarCard, type GalleryDensity } from './car-card';
import { CarListView } from './car-list-view';
import { CarTableView } from './car-table-view';
import { CarGroupedView, type GroupByOption } from './car-grouped-view';
import { BulkActionBar } from './bulk-action-bar';
import { ActiveFilterChips, type FilterChip } from './active-filter-chips';
import { FilterSheet } from './filter-sheet';
import { useReferenceData } from './hooks/use-reference-data';
import { useFavouriteMutation } from './hooks/use-favourite-mutation';

const DENSITY_KEY = 'castline.galleryDensity';
const VIEW_KEY = 'castline.collectionView';
const VIRTUAL_THRESHOLD = 60;

export type CollectionViewMode = 'gallery' | 'list' | 'table' | 'grouped';

export interface CollectionGalleryPageProps {
  title: string;
  description?: string;
  search: CollectionSearch;
  onSearchChange: (next: CollectionSearch) => void;
  lockedFavourites?: boolean;
  hideSaveSmartCollection?: boolean;
  onOpenQuickAdd: () => void;
}

function getColumnCount(width: number, density: GalleryDensity): number {
  if (density === 'compact') {
    if (width >= 1280) return 6;
    if (width >= 1024) return 5;
    if (width >= 768) return 4;
    if (width >= 640) return 3;
    return 2;
  }
  if (density === 'large') {
    if (width >= 1024) return 3;
    if (width >= 640) return 2;
    return 1;
  }
  if (width >= 1024) return 4;
  if (width >= 768) return 3;
  return 2;
}

export function CollectionGalleryPage({
  title,
  description,
  search,
  onSearchChange,
  lockedFavourites,
  hideSaveSmartCollection,
  onOpenQuickAdd,
}: CollectionGalleryPageProps) {
  const qc = useQueryClient();
  const [filterOpen, setFilterOpen] = useState(false);
  const [searchInput, setSearchInput] = useState(search.q ?? '');
  const debouncedSearch = useDebouncedValue(searchInput, 250);

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [groupBy, setGroupBy] = useState<GroupByOption>('diecast_manufacturer');

  // Table pagination state
  const [tablePageIndex, setTablePageIndex] = useState(0);
  const [tablePageSize, setTablePageSize] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('castline.tablePrefs');
      if (raw) {
        const parsed = JSON.parse(raw) as { pageSize?: number };
        if (parsed.pageSize === 25 || parsed.pageSize === 50 || parsed.pageSize === 100) {
          return parsed.pageSize;
        }
      }
    } catch {
      // Ignore storage error
    }
    return 25;
  });

  // Save Smart Collection dialog
  const [saveSmartOpen, setSaveSmartOpen] = useState(false);
  const [smartName, setSmartName] = useState('');
  const [smartDesc, setSmartDesc] = useState('');

  const settingsQuery = useQuery(settingsQueryOptions());

  const [density, setDensity] = useState<GalleryDensity>(() => {
    try {
      const saved = localStorage.getItem(DENSITY_KEY);
      if (saved === 'compact' || saved === 'comfortable' || saved === 'large') return saved;
    } catch {
      // Ignore storage error
    }
    return 'comfortable';
  });

  const [viewMode, setViewMode] = useState<CollectionViewMode>(() => {
    try {
      const saved = localStorage.getItem(VIEW_KEY);
      if (saved === 'gallery' || saved === 'list' || saved === 'table' || saved === 'grouped') {
        return saved;
      }
    } catch {
      // Ignore storage error
    }
    return 'gallery';
  });

  useEffect(() => {
    const remote = settingsQuery.data?.galleryDensity;
    if (remote === 'compact' || remote === 'comfortable' || remote === 'large') {
      setDensity(remote);
    }
  }, [settingsQuery.data?.galleryDensity]);

  useEffect(() => {
    const remote = settingsQuery.data?.collectionView;
    if (remote === 'gallery' || remote === 'list' || remote === 'table' || remote === 'grouped') {
      setViewMode(remote);
    }
  }, [settingsQuery.data?.collectionView]);

  const updateSettingsMutation = useMutation({
    mutationFn: api.settings.update,
    onSuccess: (updated) => {
      qc.setQueryData(queryKeys.settings, updated);
    },
  });

  const handleDensityChange = (val: string) => {
    if (val !== 'compact' && val !== 'comfortable' && val !== 'large') return;
    setDensity(val);
    try {
      localStorage.setItem(DENSITY_KEY, val);
    } catch {
      // Ignore storage error
    }
    updateSettingsMutation.mutate({ galleryDensity: val });
  };

  const handleViewChange = (val: string) => {
    if (val !== 'gallery' && val !== 'list' && val !== 'table' && val !== 'grouped') return;
    setViewMode(val);
    setTablePageIndex(0);
    try {
      localStorage.setItem(VIEW_KEY, val);
    } catch {
      // Ignore storage error
    }
    updateSettingsMutation.mutate({ collectionView: val });
  };

  useEffect(() => {
    setSearchInput(search.q ?? '');
  }, [search.q]);

  useEffect(() => {
    const trimmed = debouncedSearch.trim() || undefined;
    if (trimmed !== (search.q || undefined)) {
      setTablePageIndex(0);
      onSearchChange({ ...search, q: trimmed });
    }
  }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  const effectiveParams = useMemo(
    () => ({
      ...search,
      is_favourite: lockedFavourites ? true : search.is_favourite,
      sort: search.sort ?? 'created_desc',
    }),
    [search, lockedFavourites],
  );

  // Reset table page when filter params change
  const filterSignature = JSON.stringify(effectiveParams);
  useEffect(() => {
    setTablePageIndex(0);
  }, [filterSignature]);

  const carsInfiniteQuery = useInfiniteQuery({
    ...carsInfiniteQueryOptions(effectiveParams),
    enabled: viewMode !== 'table',
  });

  const carsTableQuery = useQuery({
    ...carsListQueryOptions({
      ...effectiveParams,
      limit: tablePageSize,
      offset: tablePageIndex * tablePageSize,
    }),
    enabled: viewMode === 'table',
  });

  const ref = useReferenceData(search.diecast_manufacturer_id);
  const favMutation = useFavouriteMutation();

  const items = useMemo(
    () =>
      viewMode === 'table'
        ? (carsTableQuery.data?.items ?? [])
        : (carsInfiniteQuery.data?.pages.flatMap((p) => p.items) ?? []),
    [viewMode, carsTableQuery.data, carsInfiniteQuery.data],
  );
  const total =
    viewMode === 'table'
      ? (carsTableQuery.data?.total ?? 0)
      : (carsInfiniteQuery.data?.pages[0]?.total ?? 0);
  const summary =
    viewMode === 'table' ? carsTableQuery.data?.summary : carsInfiniteQuery.data?.pages[0]?.summary;

  const isLoading = viewMode === 'table' ? carsTableQuery.isLoading : carsInfiniteQuery.isLoading;
  const isError = viewMode === 'table' ? carsTableQuery.isError : carsInfiniteQuery.isError;
  const queryError = viewMode === 'table' ? carsTableQuery.error : carsInfiniteQuery.error;

  const updateSearch = (patch: Partial<CollectionSearch>) => {
    onSearchChange({ ...search, ...patch });
  };

  const clearAllFilters = () => {
    setSearchInput('');
    onSearchChange({ sort: search.sort });
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectPage = (ids: string[], select: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (select) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  };

  const handleSelectAllVisible = () => {
    setSelectedIds(new Set(items.map((c) => c.id)));
  };

  const handleClearSelection = () => {
    setSelectedIds(new Set());
  };

  const chips = useMemo<FilterChip[]>(() => {
    const out: FilterChip[] = [];
    if (search.q) out.push({ key: 'q', label: `Search: ${search.q}` });
    if (search.vehicle_manufacturer_id) {
      const m = ref.vehicleManufacturers.find((x) => x.id === search.vehicle_manufacturer_id);
      out.push({ key: 'vehicle_manufacturer_id', label: `Make: ${m?.name ?? 'Selected'}` });
    }
    if (search.diecast_manufacturer_id) {
      const m = ref.diecastManufacturers.find((x) => x.id === search.diecast_manufacturer_id);
      out.push({ key: 'diecast_manufacturer_id', label: `Brand: ${m?.name ?? 'Selected'}` });
    }
    if (search.scale_id) {
      const s = ref.scales.find((x) => x.id === search.scale_id);
      out.push({ key: 'scale_id', label: `Scale: ${s?.label ?? 'Selected'}` });
    }
    if (search.series_id) {
      const s = ref.series.find((x) => x.id === search.series_id);
      out.push({ key: 'series_id', label: `Series: ${s?.name ?? 'Selected'}` });
    }
    if (search.edition_id) {
      const e = ref.editions.find((x) => x.id === search.edition_id);
      out.push({ key: 'edition_id', label: `Edition: ${e?.name ?? 'Selected'}` });
    }
    if (search.category_id) {
      const c = ref.categories.find((x) => x.id === search.category_id);
      out.push({ key: 'category_id', label: `Category: ${c?.name ?? 'Selected'}` });
    }
    if (search.tag_id) {
      const t = ref.tags.find((x) => x.id === search.tag_id);
      out.push({ key: 'tag_id', label: `Tag: ${t?.name ?? 'Selected'}` });
    }
    if (search.location_id) {
      const l = ref.locations.find((x) => x.id === search.location_id);
      out.push({ key: 'location_id', label: `Location: ${l?.name ?? 'Selected'}` });
    }
    if (search.colour) out.push({ key: 'colour', label: `Colour: ${search.colour}` });
    if (search.release_year)
      out.push({ key: 'release_year', label: `Year: ${search.release_year}` });
    if (search.ownership_status) {
      out.push({ key: 'ownership_status', label: `Status: ${search.ownership_status}` });
    }
    if (search.vehicle_condition) {
      out.push({ key: 'vehicle_condition', label: `Car: ${search.vehicle_condition}` });
    }
    if (search.packaging_condition) {
      out.push({ key: 'packaging_condition', label: `Pack: ${search.packaging_condition}` });
    }
    if (search.purchase_date_from) {
      out.push({ key: 'purchase_date_from', label: `From: ${search.purchase_date_from}` });
    }
    if (search.purchase_date_to) {
      out.push({ key: 'purchase_date_to', label: `To: ${search.purchase_date_to}` });
    }
    if (search.has_images === true) out.push({ key: 'has_images', label: 'Has photos' });
    if (search.has_images === false) out.push({ key: 'has_images', label: 'Missing photos' });
    if (search.unassigned) out.push({ key: 'unassigned', label: 'Unassigned storage' });
    if (!lockedFavourites && search.is_favourite) {
      out.push({ key: 'is_favourite', label: 'Favourites' });
    }
    if (search.archived_only) out.push({ key: 'archived_only', label: 'Archived only' });
    else if (search.include_archived) {
      out.push({ key: 'include_archived', label: 'Including archived' });
    }
    return out;
  }, [search, ref, lockedFavourites]);

  const saveSmartMutation = useMutation({
    mutationFn: () => {
      const filtersObj: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(search)) {
        if (k === 'sort' || v === undefined || v === null || v === '') continue;
        filtersObj[k] = v;
      }
      if (lockedFavourites) filtersObj.is_favourite = true;
      return api.smartCollections.create({
        name: smartName.trim(),
        description: smartDesc.trim() || null,
        filters: JSON.stringify(filtersObj),
      });
    },
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: queryKeys.smartCollections.all });
      toast.success(`Saved smart collection "${created.name}"`);
      setSaveSmartOpen(false);
      setSmartName('');
      setSmartDesc('');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  // Virtualisation for large galleries (> 60 items)
  const galleryRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(1200);
  useEffect(() => {
    const el = galleryRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    setContainerWidth(el.clientWidth || 1200);
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setContainerWidth(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [viewMode]);

  const shouldVirtualise = viewMode === 'gallery' && items.length > VIRTUAL_THRESHOLD;
  const colCount = getColumnCount(containerWidth, density);
  const rowCount = Math.ceil(items.length / colCount);
  const estimatedRowHeight = density === 'compact' ? 240 : density === 'large' ? 390 : 305;

  const virtualizer = useWindowVirtualizer({
    count: shouldVirtualise ? rowCount : 0,
    estimateSize: () => estimatedRowHeight,
    overscan: 3,
  });

  const gridClasses =
    density === 'compact'
      ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3'
      : density === 'large'
        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'
        : 'grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4';

  const activeFilterCount = chips.filter((c) => c.key !== 'q').length;
  const showSelectCheckboxes = selectMode || selectedIds.size > 0;

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>

        {summary && (
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-semibold tabular-nums text-foreground">
                {summary.total_entries}
              </span>
              <span>entries</span>
            </div>
            <div className="h-3.5 w-px bg-border" />
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-semibold tabular-nums text-foreground">
                {summary.total_quantity}
              </span>
              <span>cars</span>
            </div>
            <div className="h-3.5 w-px bg-border" />
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-semibold tabular-nums text-foreground">
                {summary.favourites_count}
              </span>
              <span>favourites</span>
            </div>
            {summary.archived_count > 0 && (
              <>
                <div className="h-3.5 w-px bg-border" />
                <button
                  type="button"
                  onClick={() =>
                    updateSearch({
                      archived_only: search.archived_only ? undefined : true,
                      include_archived: undefined,
                    })
                  }
                  className={cn(
                    'flex items-baseline gap-1.5 hover:text-foreground transition-colors cursor-pointer',
                    search.archived_only && 'text-foreground underline underline-offset-4',
                  )}
                >
                  <span className="text-base font-semibold tabular-nums">
                    {summary.archived_count}
                  </span>
                  <span>archived</span>
                </button>
              </>
            )}
          </div>
        )}
      </header>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1 max-w-md">
          <MagnifyingGlass
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search model, brand, casting #, series, tag…"
            aria-label="Search collection"
            className="pl-9 pr-8"
          />
          {searchInput && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setSearchInput('');
                updateSearch({ q: undefined });
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          <Button variant="outline" size="sm" onClick={() => setFilterOpen(true)}>
            <Funnel size={14} />
            Filters
            {activeFilterCount > 0 && (
              <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold tabular-nums text-primary-foreground">
                {activeFilterCount}
              </span>
            )}
          </Button>

          {!hideSaveSmartCollection && chips.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => setSaveSmartOpen(true)}>
              <BookmarkSimple size={14} />
              Save smart
            </Button>
          )}

          {viewMode !== 'table' && items.length > 0 && (
            <Button
              variant={showSelectCheckboxes ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => {
                if (showSelectCheckboxes) {
                  setSelectMode(false);
                  setSelectedIds(new Set());
                } else {
                  setSelectMode(true);
                }
              }}
            >
              <CheckSquare size={14} weight={showSelectCheckboxes ? 'fill' : 'regular'} />
              Select
            </Button>
          )}

          <Select
            value={search.sort ?? 'created_desc'}
            onValueChange={(v) => updateSearch({ sort: v as CollectionSearch['sort'] })}
          >
            <SelectTrigger className="h-8 w-[172px] text-xs" aria-label="Sort collection">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <ToggleGroup
            type="single"
            value={viewMode}
            onValueChange={handleViewChange}
            aria-label="Collection view"
          >
            <ToggleGroupItem value="gallery" aria-label="Gallery view" title="Gallery">
              <GridFour size={14} />
            </ToggleGroupItem>
            <ToggleGroupItem value="list" aria-label="List view" title="List">
              <ListBullets size={14} />
            </ToggleGroupItem>
            <ToggleGroupItem value="table" aria-label="Table view" title="Table">
              <TableIcon size={14} />
            </ToggleGroupItem>
            <ToggleGroupItem value="grouped" aria-label="Grouped view" title="Grouped">
              <FolderSimple size={14} />
            </ToggleGroupItem>
          </ToggleGroup>

          {(viewMode === 'gallery' || viewMode === 'grouped') && (
            <ToggleGroup
              type="single"
              value={density}
              onValueChange={handleDensityChange}
              aria-label="Gallery density"
            >
              <ToggleGroupItem value="compact" aria-label="Compact density" title="Compact">
                <SquaresFour size={14} />
              </ToggleGroupItem>
              <ToggleGroupItem
                value="comfortable"
                aria-label="Comfortable density"
                title="Comfortable"
              >
                <GridFour size={14} />
              </ToggleGroupItem>
              <ToggleGroupItem value="large" aria-label="Large density" title="Large">
                <Rectangle size={14} />
              </ToggleGroupItem>
            </ToggleGroup>
          )}
        </div>
      </div>

      <ActiveFilterChips
        chips={chips}
        onRemove={(key) => {
          if (key === 'q') setSearchInput('');
          updateSearch({ [key]: undefined });
        }}
        onClearAll={clearAllFilters}
      />

      {isError ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center">
          <p className="text-sm font-medium text-destructive">Failed to load collection</p>
          <p className="mt-1 text-xs text-muted-foreground">{(queryError as Error).message}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() =>
              void (viewMode === 'table' ? carsTableQuery.refetch() : carsInfiniteQuery.refetch())
            }
          >
            Try again
          </Button>
        </div>
      ) : isLoading ? (
        <div className={cn('grid', gridClasses)}>
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-lg border border-border bg-card">
              <Skeleton className="aspect-[4/3] w-full rounded-none" />
              <div className="space-y-2 p-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
          {lockedFavourites ? (
            <Heart size={44} weight="duotone" className="text-muted-foreground/60" />
          ) : (
            <CarProfile size={48} weight="duotone" className="text-muted-foreground/60" />
          )}
          <h2 className="mt-3 text-base font-semibold tracking-tight text-foreground">
            {chips.length > 0
              ? 'No matching cars'
              : lockedFavourites
                ? 'No favourites yet'
                : 'Your garage is empty'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {chips.length > 0
              ? 'Try adjusting your search query or clearing some filters.'
              : lockedFavourites
                ? 'Tap the heart on any model in your garage to highlight it here.'
                : 'Start cataloguing your diecast collection in seconds.'}
          </p>
          <div className="mt-5 flex items-center gap-2">
            {chips.length > 0 ? (
              <Button variant="outline" size="sm" onClick={clearAllFilters}>
                Clear all filters
              </Button>
            ) : !lockedFavourites ? (
              <Button size="sm" onClick={onOpenQuickAdd}>
                <Plus size={15} weight="bold" />
                Add your first car
              </Button>
            ) : null}
          </div>
        </div>
      ) : viewMode === 'table' ? (
        <CarTableView
          items={items}
          total={total}
          pageIndex={tablePageIndex}
          pageSize={tablePageSize}
          sort={effectiveParams.sort}
          isFetching={carsTableQuery.isFetching}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onSelectPage={handleSelectPage}
          onSortChange={(sort) => updateSearch({ sort })}
          onPageChange={setTablePageIndex}
          onPageSizeChange={(size) => {
            setTablePageSize(size);
            setTablePageIndex(0);
          }}
          onToggleFavourite={(id, next) => favMutation.mutate({ id, isFavourite: next })}
        />
      ) : viewMode === 'list' ? (
        <>
          <CarListView
            items={items}
            selectable={showSelectCheckboxes}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onToggleFavourite={(id, next) => favMutation.mutate({ id, isFavourite: next })}
          />
          <div className="flex flex-col items-center justify-center gap-2 pt-4">
            <p className="text-xs text-muted-foreground tabular-nums">
              Showing {items.length} of {total}
            </p>
            {carsInfiniteQuery.hasNextPage && (
              <Button
                variant="outline"
                disabled={carsInfiniteQuery.isFetchingNextPage}
                onClick={() => void carsInfiniteQuery.fetchNextPage()}
              >
                {carsInfiniteQuery.isFetchingNextPage ? 'Loading…' : 'Load more'}
              </Button>
            )}
          </div>
        </>
      ) : viewMode === 'grouped' ? (
        <>
          <CarGroupedView
            items={items}
            groupBy={groupBy}
            onGroupByChange={setGroupBy}
            density={density}
            selectable={showSelectCheckboxes}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onToggleFavourite={(id, next) => favMutation.mutate({ id, isFavourite: next })}
          />
          <div className="flex flex-col items-center justify-center gap-2 pt-4">
            <p className="text-xs text-muted-foreground tabular-nums">
              Showing {items.length} of {total}
            </p>
            {carsInfiniteQuery.hasNextPage && (
              <Button
                variant="outline"
                disabled={carsInfiniteQuery.isFetchingNextPage}
                onClick={() => void carsInfiniteQuery.fetchNextPage()}
              >
                {carsInfiniteQuery.isFetchingNextPage ? 'Loading…' : 'Load more'}
              </Button>
            )}
          </div>
        </>
      ) : (
        <>
          <div ref={galleryRef}>
            {shouldVirtualise ? (
              <div
                style={{
                  height: `${virtualizer.getTotalSize()}px`,
                  position: 'relative',
                  width: '100%',
                }}
              >
                {virtualizer.getVirtualItems().map((vRow) => {
                  const start = vRow.index * colCount;
                  const rowItems = items.slice(start, start + colCount);
                  return (
                    <div
                      key={vRow.key}
                      data-index={vRow.index}
                      ref={virtualizer.measureElement}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        transform: `translateY(${vRow.start}px)`,
                      }}
                      className={cn('grid pb-4', gridClasses)}
                    >
                      {rowItems.map((car) => (
                        <CarCard
                          key={car.id}
                          car={car}
                          density={density}
                          selectable={showSelectCheckboxes}
                          selected={selectedIds.has(car.id)}
                          onToggleSelect={toggleSelect}
                          onToggleFavourite={(id, next) =>
                            favMutation.mutate({ id, isFavourite: next })
                          }
                        />
                      ))}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className={cn('grid', gridClasses)}>
                {items.map((car) => (
                  <CarCard
                    key={car.id}
                    car={car}
                    density={density}
                    selectable={showSelectCheckboxes}
                    selected={selectedIds.has(car.id)}
                    onToggleSelect={toggleSelect}
                    onToggleFavourite={(id, next) => favMutation.mutate({ id, isFavourite: next })}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col items-center justify-center gap-2 pt-4">
            <p className="text-xs text-muted-foreground tabular-nums">
              Showing {items.length} of {total}
            </p>
            {carsInfiniteQuery.hasNextPage && (
              <Button
                variant="outline"
                disabled={carsInfiniteQuery.isFetchingNextPage}
                onClick={() => void carsInfiniteQuery.fetchNextPage()}
              >
                {carsInfiniteQuery.isFetchingNextPage ? 'Loading…' : 'Load more'}
              </Button>
            )}
          </div>
        </>
      )}

      <BulkActionBar
        selectedIds={selectedIds}
        totalVisible={items.length}
        onSelectAllVisible={handleSelectAllVisible}
        onClear={handleClearSelection}
      />

      <FilterSheet
        open={filterOpen}
        onOpenChange={setFilterOpen}
        search={search}
        onUpdate={updateSearch}
        onClearAll={clearAllFilters}
        hideFavouriteFilter={lockedFavourites}
      />

      <Dialog open={saveSmartOpen} onOpenChange={setSaveSmartOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save as Smart Collection</DialogTitle>
            <DialogDescription>
              Dynamically save the active filter combination so it stays up to date automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="smart-name">Name</Label>
              <Input
                id="smart-name"
                value={smartName}
                onChange={(e) => setSmartName(e.target.value)}
                placeholder="e.g. Porsche 1:64 Premium"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="smart-desc">Description (optional)</Label>
              <Textarea
                id="smart-desc"
                value={smartDesc}
                onChange={(e) => setSmartDesc(e.target.value)}
                placeholder="What this dynamic collection tracks"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSaveSmartOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!smartName.trim() || saveSmartMutation.isPending}
              onClick={() => saveSmartMutation.mutate()}
            >
              {saveSmartMutation.isPending ? 'Saving…' : 'Save collection'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
