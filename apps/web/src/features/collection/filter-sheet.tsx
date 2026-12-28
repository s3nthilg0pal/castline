import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Combobox } from '@/components/shared/combobox';
import type { CollectionSearch } from './car-schema';
import { OWNERSHIP_STATUSES } from './car-schema';
import { useReferenceData } from './hooks/use-reference-data';

export interface FilterSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  search: CollectionSearch;
  onUpdate: (patch: Partial<CollectionSearch>) => void;
  onClearAll: () => void;
  hideFavouriteFilter?: boolean;
}

export function FilterSheet({
  open,
  onOpenChange,
  search,
  onUpdate,
  onClearAll,
  hideFavouriteFilter,
}: FilterSheetProps) {
  const ref = useReferenceData(search.diecast_manufacturer_id);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full max-w-sm">
        <SheetHeader>
          <SheetTitle>Filter collection</SheetTitle>
          <SheetDescription>Combine multiple criteria. Filters stay in the URL.</SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Vehicle
            </h4>
            <div className="space-y-1.5">
              <Label>Vehicle Make</Label>
              <Combobox
                value={search.vehicle_manufacturer_id}
                onChange={(v) => onUpdate({ vehicle_manufacturer_id: v || undefined })}
                placeholder="Any make"
                options={ref.vehicleManufacturers.map((m) => ({
                  value: m.id,
                  label: m.name,
                  sublabel: String(m.car_count),
                }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Combobox
                value={search.category_id}
                onChange={(v) => onUpdate({ category_id: v || undefined })}
                placeholder="Any category"
                options={ref.categories.map((c) => ({
                  value: c.id,
                  label: c.name,
                  sublabel: String(c.car_count),
                }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="filter-colour">Colour</Label>
              <Input
                id="filter-colour"
                placeholder="e.g. Red, Bayside Blue"
                value={search.colour ?? ''}
                onChange={(e) => onUpdate({ colour: e.target.value || undefined })}
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Diecast
            </h4>
            <div className="space-y-1.5">
              <Label>Brand</Label>
              <Combobox
                value={search.diecast_manufacturer_id}
                onChange={(v) =>
                  onUpdate({
                    diecast_manufacturer_id: v || undefined,
                    series_id: undefined,
                  })
                }
                placeholder="Any brand"
                options={ref.diecastManufacturers.map((m) => ({
                  value: m.id,
                  label: m.name,
                  sublabel: String(m.car_count),
                }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Scale</Label>
                <Combobox
                  value={search.scale_id}
                  onChange={(v) => onUpdate({ scale_id: v || undefined })}
                  placeholder="Any scale"
                  options={ref.scales.map((s) => ({
                    value: s.id,
                    label: s.label,
                    sublabel: String(s.car_count),
                  }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="filter-year">Release Year</Label>
                <Input
                  id="filter-year"
                  type="number"
                  placeholder="2025"
                  value={search.release_year ?? ''}
                  onChange={(e) =>
                    onUpdate({
                      release_year: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Series</Label>
              <Combobox
                value={search.series_id}
                onChange={(v) => onUpdate({ series_id: v || undefined })}
                placeholder="Any series"
                options={ref.series.map((s) => ({
                  value: s.id,
                  label: s.name,
                  sublabel: search.diecast_manufacturer_id
                    ? undefined
                    : s.diecast_manufacturer_name,
                }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Edition</Label>
              <Combobox
                value={search.edition_id}
                onChange={(v) => onUpdate({ edition_id: v || undefined })}
                placeholder="Any edition"
                options={ref.editions.map((e) => ({
                  value: e.id,
                  label: e.name,
                  sublabel: String(e.car_count),
                }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Tag</Label>
              <Combobox
                value={search.tag_id}
                onChange={(v) => onUpdate({ tag_id: v || undefined })}
                placeholder="Any tag"
                options={ref.tags.map((t) => ({
                  value: t.id,
                  label: t.name,
                  sublabel: String(t.car_count),
                }))}
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Ownership & Status
            </h4>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={search.ownership_status ?? '__all__'}
                onValueChange={(v) =>
                  onUpdate({
                    ownership_status:
                      v === '__all__' ? undefined : (v as CollectionSearch['ownership_status']),
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Any status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Any status</SelectItem>
                  {OWNERSHIP_STATUSES.map((st) => (
                    <SelectItem key={st} value={st} className="capitalize">
                      {st}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Storage Location</Label>
              <Combobox
                value={search.location_id}
                onChange={(v) => onUpdate({ location_id: v || undefined })}
                placeholder="Any location"
                options={ref.locations.map((l) => ({
                  value: l.id,
                  label: l.name,
                  sublabel: l.location_type,
                }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="filter-vcond">Car Cond.</Label>
                <Input
                  id="filter-vcond"
                  placeholder="Mint"
                  value={search.vehicle_condition ?? ''}
                  onChange={(e) => onUpdate({ vehicle_condition: e.target.value || undefined })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="filter-pcond">Pack Cond.</Label>
                <Input
                  id="filter-pcond"
                  placeholder="Mint"
                  value={search.packaging_condition ?? ''}
                  onChange={(e) => onUpdate({ packaging_condition: e.target.value || undefined })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="filter-from">Bought From</Label>
                <Input
                  id="filter-from"
                  type="date"
                  value={search.purchase_date_from ?? ''}
                  onChange={(e) => onUpdate({ purchase_date_from: e.target.value || undefined })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="filter-to">Bought To</Label>
                <Input
                  id="filter-to"
                  type="date"
                  value={search.purchase_date_to ?? ''}
                  onChange={(e) => onUpdate({ purchase_date_to: e.target.value || undefined })}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Photographs</Label>
              <Select
                value={
                  search.has_images === true
                    ? 'yes'
                    : search.has_images === false
                      ? 'no'
                      : '__all__'
                }
                onValueChange={(v) =>
                  onUpdate({
                    has_images: v === 'yes' ? true : v === 'no' ? false : undefined,
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="All entries" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All entries</SelectItem>
                  <SelectItem value="yes">With photos</SelectItem>
                  <SelectItem value="no">Missing photos</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {!hideFavouriteFilter && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  id="filter-fav"
                  type="checkbox"
                  checked={Boolean(search.is_favourite)}
                  onChange={(e) => onUpdate({ is_favourite: e.target.checked ? true : undefined })}
                  className="h-4 w-4 rounded border-border accent-primary"
                />
                <Label
                  htmlFor="filter-fav"
                  className="normal-case text-sm font-normal text-foreground"
                >
                  Favourites only
                </Label>
              </div>
            )}
            <div className="flex items-center gap-2">
              <input
                id="filter-archived"
                type="checkbox"
                checked={Boolean(search.include_archived)}
                onChange={(e) =>
                  onUpdate({
                    include_archived: e.target.checked ? true : undefined,
                    archived_only: undefined,
                  })
                }
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <Label
                htmlFor="filter-archived"
                className="normal-case text-sm font-normal text-foreground"
              >
                Include archived entries
              </Label>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-border px-5 py-3">
          <Button variant="ghost" size="sm" onClick={onClearAll}>
            Clear all
          </Button>
          <Button size="sm" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
