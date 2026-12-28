import { Link } from '@tanstack/react-router';
import { CarProfile, EyeSlash, Heart, Images } from '@phosphor-icons/react';
import type { CarSummary } from '@castline/api-client';
import { getCarImageUrl } from '@castline/api-client';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { cn, getEditionBadgeClasses } from '@/lib/utils';

export type GalleryDensity = 'compact' | 'comfortable' | 'large';

export interface CarCardProps {
  car: CarSummary;
  density: GalleryDensity;
  onToggleFavourite: (id: string, nextValue: boolean) => void;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
}

export function CarCard({
  car,
  density,
  onToggleFavourite,
  selectable,
  selected,
  onToggleSelect,
}: CarCardProps) {
  const thumbUrl = car.primary_image_id ? getCarImageUrl(car.primary_image_id, 'thumb') : null;
  const title = car.vehicle_manufacturer_name
    ? `${car.vehicle_manufacturer_name} ${car.vehicle_model}`
    : car.vehicle_model;
  const isSpecialEdition = car.edition_name && car.edition_name.toLowerCase() !== 'regular';

  return (
    <article
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-lg border border-border bg-card transition-all duration-150 hover:border-foreground/25 hover:shadow-sm',
        car.archived_at && 'opacity-70',
        selected && 'border-primary ring-2 ring-primary/25',
      )}
    >
      {selectable && onToggleSelect && (
        <div className="absolute left-2 top-2 z-20 rounded bg-background/90 p-0.5 shadow-xs backdrop-blur-[2px]">
          <Checkbox
            checked={Boolean(selected)}
            onCheckedChange={() => onToggleSelect(car.id)}
            aria-label={`Select ${title}`}
          />
        </div>
      )}

      <Link
        to="/cars/$carId"
        params={{ carId: car.id }}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-muted"
      >
        {thumbUrl ? (
          <img
            src={thumbUrl}
            alt={title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-muted-foreground/55">
            <CarProfile size={density === 'compact' ? 32 : 44} weight="duotone" />
            {density !== 'compact' && (
              <span className="text-[11px] font-medium tracking-wide">No photo</span>
            )}
          </div>
        )}

        {car.quantity > 1 && (
          <span
            className="absolute bottom-2 left-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white backdrop-blur-[2px]"
            title={`${car.quantity} owned`}
          >
            ×{car.quantity}
          </span>
        )}

        {car.image_count > 1 && (
          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-white backdrop-blur-[2px]">
            <Images size={12} />
            {car.image_count}
          </span>
        )}

        {car.archived_at && (
          <span className="absolute left-2 top-2 rounded-md bg-zinc-900/80 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-100">
            Archived
          </span>
        )}
        {!car.archived_at && !car.is_public && (
          <span
            className={cn(
              'absolute top-2 inline-flex items-center gap-1 rounded-md bg-zinc-900/80 px-1.5 py-0.5 text-[10px] font-medium text-zinc-100 backdrop-blur-[2px]',
              selectable ? 'left-9' : 'left-2',
            )}
            title="Hidden from Guest Portal"
          >
            <EyeSlash size={11} />
            Private
          </span>
        )}
      </Link>

      <button
        type="button"
        aria-label={car.is_favourite ? 'Remove from favourites' : 'Add to favourites'}
        aria-pressed={car.is_favourite}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onToggleFavourite(car.id, !car.is_favourite);
        }}
        className={cn(
          'absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full border transition-all cursor-pointer',
          car.is_favourite
            ? 'border-rose-500/30 bg-background/90 text-rose-500 opacity-100 shadow-xs'
            : 'border-white/20 bg-black/45 text-white opacity-0 hover:bg-black/65 group-hover:opacity-100 focus-visible:opacity-100',
        )}
      >
        <Heart size={15} weight={car.is_favourite ? 'fill' : 'regular'} />
      </button>

      <Link
        to="/cars/$carId"
        params={{ carId: car.id }}
        className={cn('flex flex-1 flex-col gap-1.5', density === 'compact' ? 'p-2.5' : 'p-3.5')}
      >
        <div className="min-w-0">
          <h3
            className={cn(
              'truncate font-semibold tracking-tight text-foreground',
              density === 'compact' ? 'text-xs' : density === 'large' ? 'text-base' : 'text-sm',
            )}
          >
            {title}
          </h3>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {car.diecast_manufacturer_name}
            {car.series_name ? ` · ${car.series_name}` : ''}
          </p>
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-1 pt-1">
          {car.scale_label && (
            <Badge variant="outline" className="tabular-nums">
              {car.scale_label}
            </Badge>
          )}
          {isSpecialEdition && car.edition_name && (
            <Badge className={getEditionBadgeClasses(car.edition_color)}>{car.edition_name}</Badge>
          )}
          {density === 'large' && car.colour && (
            <span className="ml-auto text-[11px] text-muted-foreground truncate max-w-[120px]">
              {car.colour}
            </span>
          )}
        </div>
      </Link>
    </article>
  );
}
