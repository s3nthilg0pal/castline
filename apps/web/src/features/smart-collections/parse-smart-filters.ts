import type {
  Category,
  DiecastManufacturer,
  Edition,
  LocationSummary,
  Scale,
  Series,
  TagSummary,
  VehicleManufacturer,
} from '@castline/api-client';
import type { CollectionSearch } from '@/features/collection/car-schema';

export interface ReferenceLookup {
  vehicleManufacturers: VehicleManufacturer[];
  diecastManufacturers: DiecastManufacturer[];
  series: Series[];
  scales: Scale[];
  editions: Edition[];
  categories: Category[];
  tags: TagSummary[];
  locations: LocationSummary[];
}

export function parseSmartCollectionFilters(
  rawJson: string,
  ref: ReferenceLookup,
): { search: CollectionSearch; note?: string } {
  let obj: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      obj = parsed as Record<string, unknown>;
    }
  } catch {
    return { search: {} };
  }

  const search: CollectionSearch = {};
  const notes: string[] = [];

  if (typeof obj.q === 'string' && obj.q) search.q = obj.q;
  if (typeof obj.vehicle_manufacturer_id === 'string') {
    search.vehicle_manufacturer_id = obj.vehicle_manufacturer_id;
  } else if (typeof obj.vehicleManufacturer === 'string') {
    const found = ref.vehicleManufacturers.find(
      (m) => m.name.toLowerCase() === (obj.vehicleManufacturer as string).toLowerCase(),
    );
    if (found) search.vehicle_manufacturer_id = found.id;
  }

  if (typeof obj.diecast_manufacturer_id === 'string') {
    search.diecast_manufacturer_id = obj.diecast_manufacturer_id;
  } else if (typeof obj.diecastManufacturer === 'string') {
    const found = ref.diecastManufacturers.find(
      (m) => m.name.toLowerCase() === (obj.diecastManufacturer as string).toLowerCase(),
    );
    if (found) search.diecast_manufacturer_id = found.id;
  }

  if (typeof obj.scale_id === 'string') {
    search.scale_id = obj.scale_id;
  } else if (typeof obj.scale === 'string') {
    const found = ref.scales.find(
      (s) => s.label.toLowerCase() === (obj.scale as string).toLowerCase(),
    );
    if (found) search.scale_id = found.id;
  }

  if (typeof obj.series_id === 'string') {
    search.series_id = obj.series_id;
  } else if (typeof obj.series === 'string') {
    const found = ref.series.find(
      (s) => s.name.toLowerCase() === (obj.series as string).toLowerCase(),
    );
    if (found) search.series_id = found.id;
  }

  if (typeof obj.edition_id === 'string') {
    search.edition_id = obj.edition_id;
  } else if (typeof obj.edition === 'string') {
    const found = ref.editions.find(
      (e) => e.name.toLowerCase() === (obj.edition as string).toLowerCase(),
    );
    if (found) search.edition_id = found.id;
  } else if (Array.isArray(obj.editions) && obj.editions.length > 0) {
    const names = obj.editions.filter((x): x is string => typeof x === 'string');
    const first = ref.editions.find((e) => e.name.toLowerCase() === names[0]?.toLowerCase());
    if (first) search.edition_id = first.id;
    if (names.length > 1) {
      notes.push(
        `Showing first edition filter (${names[0]}); saved rule includes: ${names.join(', ')}`,
      );
    }
  }

  if (typeof obj.category_id === 'string') search.category_id = obj.category_id;
  if (typeof obj.location_id === 'string') search.location_id = obj.location_id;
  if (typeof obj.tag_id === 'string') search.tag_id = obj.tag_id;
  if (typeof obj.colour === 'string') search.colour = obj.colour;
  if (typeof obj.vehicle_condition === 'string') search.vehicle_condition = obj.vehicle_condition;
  if (typeof obj.packaging_condition === 'string') {
    search.packaging_condition = obj.packaging_condition;
  }
  if (typeof obj.ownership_status === 'string') {
    search.ownership_status = obj.ownership_status as CollectionSearch['ownership_status'];
  }
  if (typeof obj.release_year === 'number') search.release_year = obj.release_year;
  if (typeof obj.purchase_date_from === 'string') {
    search.purchase_date_from = obj.purchase_date_from;
  }
  if (typeof obj.purchase_date_to === 'string') search.purchase_date_to = obj.purchase_date_to;
  if (typeof obj.is_favourite === 'boolean') search.is_favourite = obj.is_favourite;
  if (typeof obj.isFavourite === 'boolean') search.is_favourite = obj.isFavourite;
  if (typeof obj.has_images === 'boolean') search.has_images = obj.has_images;
  if (typeof obj.hasImages === 'boolean') search.has_images = obj.hasImages;
  if (obj.include_archived === true) search.include_archived = true;
  if (obj.archived_only === true) search.archived_only = true;

  return { search, note: notes.length > 0 ? notes.join(' ') : undefined };
}

export function summariseSmartFilters(rawJson: string, ref: ReferenceLookup): string[] {
  let obj: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      obj = parsed as Record<string, unknown>;
    }
  } catch {
    return [];
  }

  const labels: string[] = [];
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined || val === null || val === '') continue;
    if (key === 'q') labels.push(`Search: ${String(val)}`);
    else if (key === 'vehicle_manufacturer_id') {
      const m = ref.vehicleManufacturers.find((x) => x.id === val);
      labels.push(`Make: ${m?.name ?? 'Selected'}`);
    } else if (key === 'vehicleManufacturer') labels.push(`Make: ${String(val)}`);
    else if (key === 'diecast_manufacturer_id') {
      const m = ref.diecastManufacturers.find((x) => x.id === val);
      labels.push(`Brand: ${m?.name ?? 'Selected'}`);
    } else if (key === 'diecastManufacturer') labels.push(`Brand: ${String(val)}`);
    else if (key === 'scale_id') {
      const s = ref.scales.find((x) => x.id === val);
      labels.push(`Scale: ${s?.label ?? 'Selected'}`);
    } else if (key === 'scale') labels.push(`Scale: ${String(val)}`);
    else if (key === 'series_id') {
      const s = ref.series.find((x) => x.id === val);
      labels.push(`Series: ${s?.name ?? 'Selected'}`);
    } else if (key === 'edition_id') {
      const e = ref.editions.find((x) => x.id === val);
      labels.push(`Edition: ${e?.name ?? 'Selected'}`);
    } else if (key === 'editions' && Array.isArray(val)) {
      labels.push(`Editions: ${val.join(', ')}`);
    } else if (key === 'category_id') {
      const c = ref.categories.find((x) => x.id === val);
      labels.push(`Category: ${c?.name ?? 'Selected'}`);
    } else if (key === 'location_id') {
      const l = ref.locations.find((x) => x.id === val);
      labels.push(`Location: ${l?.name ?? 'Selected'}`);
    } else if (key === 'tag_id') {
      const t = ref.tags.find((x) => x.id === val);
      labels.push(`Tag: ${t?.name ?? 'Selected'}`);
    } else if (key === 'has_images' || key === 'hasImages') {
      labels.push(val ? 'Has photos' : 'Missing photos');
    } else if (key === 'is_favourite' || key === 'isFavourite') {
      if (val) labels.push('Favourites');
    } else if (key === 'ownership_status') labels.push(`Status: ${String(val)}`);
    else if (key === 'colour') labels.push(`Colour: ${String(val)}`);
    else if (key === 'release_year') labels.push(`Year: ${String(val)}`);
    else if (key === 'archived_only' && val) labels.push('Archived only');
    else if (key === 'include_archived' && val) labels.push('Include archived');
    else labels.push(`${key}: ${String(val)}`);
  }
  return labels;
}
