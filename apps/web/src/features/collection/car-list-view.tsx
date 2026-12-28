import { Link } from '@tanstack/react-router';
import { CarProfile, Heart, MapPin } from '@phosphor-icons/react';
import type { CarSummary } from '@castline/api-client';
import { getCarImageUrl } from '@castline/api-client';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { cn, getEditionBadgeClasses } from '@/lib/utils';

export interface CarListViewProps {
  items: CarSummary[];
  selectable?: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onToggleFavourite: (id: string, nextValue: boolean) => void;
}

export function CarListView({
  items,
  selectable,
  selectedIds,
  onToggleSelect,
  onToggleFavourite,
}: CarListViewProps) {
  return (
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
      {items.map((car) => {
        const thumbUrl = car.primary_image_id
          ? getCarImageUrl(car.primary_image_id, 'thumb')
          : null;
        const title = car.vehicle_manufacturer_name
          ? `${car.vehicle_manufacturer_name} ${car.vehicle_model}`
          : car.vehicle_model;
        const isSelected = selectedIds.has(car.id);
        const isSpecialEdition = car.edition_name && car.edition_name.toLowerCase() !== 'regular';

        return (
          <div
            key={car.id}
            className={cn(
              'flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/40 sm:gap-4 sm:px-4',
              isSelected && 'bg-accent/60',
              car.archived_at && 'opacity-70',
            )}
          >
            {selectable && (
              <Checkbox
                checked={isSelected}
                onCheckedChange={() => onToggleSelect(car.id)}
                aria-label={`Select ${title}`}
              />
            )}

            <Link
              to="/cars/$carId"
              params={{ carId: car.id }}
              className="relative h-12 w-16 shrink-0 overflow-hidden rounded-md bg-muted sm:h-14 sm:w-[74px]"
            >
              {thumbUrl ? (
                <img
                  src={thumbUrl}
                  alt={title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-muted-foreground/55">
                  <CarProfile size={22} weight="duotone" />
                </div>
              )}
            </Link>

            <Link
              to="/cars/$carId"
              params={{ carId: car.id }}
              className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold tracking-tight text-foreground">
                    {title}
                  </span>
                  {car.archived_at && (
                    <Badge variant="outline" className="text-[10px] uppercase">
                      Archived
                    </Badge>
                  )}
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {car.diecast_manufacturer_name}
                  {car.series_name ? ` · ${car.series_name}` : ''}
                  {car.colour ? ` · ${car.colour}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                {car.scale_label && (
                  <Badge variant="outline" className="tabular-nums">
                    {car.scale_label}
                  </Badge>
                )}
                {isSpecialEdition && car.edition_name && (
                  <Badge className={getEditionBadgeClasses(car.edition_color)}>
                    {car.edition_name}
                  </Badge>
                )}
                {car.location_name && (
                  <span className="hidden items-center gap-1 text-xs text-muted-foreground lg:inline-flex">
                    <MapPin size={12} />
                    <span className="max-w-[140px] truncate">{car.location_name}</span>
                  </span>
                )}
                <span className="ml-1 text-xs font-medium tabular-nums text-muted-foreground">
                  ×{car.quantity}
                </span>
              </div>
            </Link>

            <button
              type="button"
              aria-label={car.is_favourite ? 'Remove from favourites' : 'Add to favourites'}
              aria-pressed={car.is_favourite}
              onClick={() => onToggleFavourite(car.id, !car.is_favourite)}
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-accent cursor-pointer',
                car.is_favourite ? 'text-rose-500' : 'text-muted-foreground',
              )}
            >
              <Heart size={16} weight={car.is_favourite ? 'fill' : 'regular'} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
