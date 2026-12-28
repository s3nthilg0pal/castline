import { useMemo, useState } from 'react';
import { CaretDown, CaretRight } from '@phosphor-icons/react';
import type { CarSummary } from '@castline/api-client';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { CarCard, type GalleryDensity } from './car-card';

export type GroupByOption =
  | 'vehicle_manufacturer'
  | 'diecast_manufacturer'
  | 'scale'
  | 'series'
  | 'edition'
  | 'location'
  | 'acquisition_year';

export const GROUP_BY_OPTIONS: Array<{ value: GroupByOption; label: string }> = [
  { value: 'diecast_manufacturer', label: 'Diecast brand' },
  { value: 'vehicle_manufacturer', label: 'Vehicle make' },
  { value: 'scale', label: 'Scale' },
  { value: 'series', label: 'Series' },
  { value: 'edition', label: 'Edition' },
  { value: 'location', label: 'Storage location' },
  { value: 'acquisition_year', label: 'Acquisition year' },
];

export function getGroupLabel(car: CarSummary, groupBy: GroupByOption): string {
  switch (groupBy) {
    case 'vehicle_manufacturer':
      return car.vehicle_manufacturer_name || 'Unknown Make';
    case 'diecast_manufacturer':
      return car.diecast_manufacturer_name || 'Unknown Brand';
    case 'scale':
      return car.scale_label || 'Unspecified Scale';
    case 'series':
      return car.series_name || 'No Series';
    case 'edition':
      return car.edition_name || 'Standard / Unspecified';
    case 'location':
      return car.location_name || 'Unassigned';
    case 'acquisition_year':
      return car.purchase_date ? car.purchase_date.slice(0, 4) : 'Unknown Year';
  }
}

export interface CarGroupedViewProps {
  items: CarSummary[];
  groupBy: GroupByOption;
  onGroupByChange: (next: GroupByOption) => void;
  density: GalleryDensity;
  selectable?: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onToggleFavourite: (id: string, nextValue: boolean) => void;
}

export function CarGroupedView({
  items,
  groupBy,
  onGroupByChange,
  density,
  selectable,
  selectedIds,
  onToggleSelect,
  onToggleFavourite,
}: CarGroupedViewProps) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());

  const groups = useMemo(() => {
    const map = new Map<string, CarSummary[]>();
    for (const car of items) {
      const label = getGroupLabel(car, groupBy);
      const list = map.get(label) ?? [];
      list.push(car);
      map.set(label, list);
    }
    return [...map.entries()].sort((a, b) => {
      if (groupBy === 'acquisition_year') return b[0].localeCompare(a[0]);
      return a[0].localeCompare(b[0]);
    });
  }, [items, groupBy]);

  const toggleGroup = (label: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  };

  const gridClasses =
    density === 'compact'
      ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3'
      : density === 'large'
        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'
        : 'grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4';

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span>Group by</span>
        <Select value={groupBy} onValueChange={(v) => onGroupByChange(v as GroupByOption)}>
          <SelectTrigger className="h-8 w-[180px] text-xs" aria-label="Group collection by">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {GROUP_BY_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="ml-auto tabular-nums">{groups.length} groups</span>
      </div>

      <div className="space-y-6">
        {groups.map(([label, groupItems]) => {
          const isCollapsed = collapsed.has(label);
          return (
            <section key={label} className="space-y-3">
              <button
                type="button"
                onClick={() => toggleGroup(label)}
                className="flex w-full items-center gap-2 border-b border-border pb-2 text-left transition-colors hover:text-foreground cursor-pointer"
              >
                {isCollapsed ? (
                  <CaretRight size={14} weight="bold" className="text-muted-foreground" />
                ) : (
                  <CaretDown size={14} weight="bold" className="text-muted-foreground" />
                )}
                <h2 className="text-sm font-semibold tracking-tight text-foreground">{label}</h2>
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                  {groupItems.length}
                </span>
              </button>

              {!isCollapsed && (
                <div className={cn('grid', gridClasses)}>
                  {groupItems.map((car) => (
                    <CarCard
                      key={car.id}
                      car={car}
                      density={density}
                      selectable={selectable}
                      selected={selectedIds.has(car.id)}
                      onToggleSelect={onToggleSelect}
                      onToggleFavourite={onToggleFavourite}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
