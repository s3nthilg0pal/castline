export interface PublicFacet {
  id: string;
  name: string;
  car_count: number;
}

export interface PublicEditionFacet {
  id: string;
  name: string;
  color: string | null;
  car_count: number;
}

export interface PublicSummary {
  portal_title: string;
  total_entries: number;
  total_quantity: number;
  diecast_manufacturers: PublicFacet[];
  vehicle_manufacturers: PublicFacet[];
  scales: PublicFacet[];
  editions: PublicEditionFacet[];
}

export interface PublicTag {
  id: string;
  name: string;
  color: string | null;
}

export interface PublicCarSummary {
  id: string;
  vehicle_model: string;
  vehicle_manufacturer_name: string | null;
  vehicle_year: number | null;
  colour: string | null;
  diecast_manufacturer_name: string;
  scale_label: string | null;
  series_name: string | null;
  edition_name: string | null;
  edition_color: string | null;
  release_year: number | null;
  quantity: number;
  location_id: string | null;
  location_name: string | null;
  is_favourite: boolean;
  primary_thumb_url: string | null;
  image_count: number;
  tags: PublicTag[];
}

export interface PublicCarListResponse {
  items: PublicCarSummary[];
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}

export interface PublicImage {
  id: string;
  thumb_url: string;
  original_url: string;
  width: number | null;
  height: number | null;
  is_primary: boolean;
}

export interface PublicCarDetail {
  id: string;
  vehicle_model: string;
  vehicle_manufacturer_name: string | null;
  vehicle_generation: string | null;
  vehicle_year: number | null;
  category_name: string | null;
  colour: string | null;
  livery: string | null;
  country_of_origin: string | null;
  diecast_manufacturer_name: string;
  scale_label: string | null;
  series_name: string | null;
  casting_number: string | null;
  product_number: string | null;
  release_year: number | null;
  edition_name: string | null;
  edition_color: string | null;
  variant: string | null;
  material: string | null;
  production_quantity: number | null;
  production_number: number | null;
  packaging_type: string | null;
  quantity: number;
  location_id: string | null;
  location_name: string | null;
  reference_links: string;
  is_favourite: boolean;
  short_code: string | null;
  tags: PublicTag[];
  images: PublicImage[];
  related: PublicCarSummary[];
}

export interface PublicLocationSummary {
  id: string;
  parent_id: string | null;
  name: string;
  location_type: string;
  description: string | null;
  short_code: string | null;
  direct_car_count: number;
  total_car_count: number;
  primary_thumb_url: string | null;
}

export interface PublicLocationDetail extends Omit<PublicLocationSummary, 'primary_thumb_url'> {
  ancestors: { id: string; name: string }[];
  children: PublicLocationSummary[];
  images: PublicImage[];
}

export interface PublicLookupResponse {
  kind: 'car' | 'location';
  id: string;
  short_code: string | null;
  label: string;
  url_path: string;
}

export function getApiBase(): string {
  const configured = (import.meta.env.VITE_PUBLIC_API_URL as string | undefined) ?? '';
  return configured.trim().replace(/\/+$/, '');
}

export function resolvePublicMediaUrl(
  path: string | null | undefined,
  base = getApiBase(),
): string | null {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const cleanBase = base.trim().replace(/\/+$/, '');
  return cleanBase ? `${cleanBase}${path}` : path;
}

export async function parsePublicError(res: Response): Promise<string> {
  if (res.status === 429) {
    const retryAfter = res.headers.get('Retry-After');
    return retryAfter
      ? `Too many requests — please wait ${retryAfter}s and try again.`
      : 'Too many requests — please wait a moment and try again.';
  }
  try {
    const data = (await res.json()) as { error?: { message?: string } };
    if (data?.error?.message) return data.error.message;
  } catch {
    // ignore invalid json
  }
  return `Request failed (HTTP ${res.status})`;
}

async function fetchPublicJson<T>(path: string): Promise<T> {
  const url = `${getApiBase()}${path}`;
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) {
    throw new Error(await parsePublicError(res));
  }
  return (await res.json()) as T;
}

export interface PublicCarQuery {
  q?: string;
  diecast_manufacturer_id?: string;
  vehicle_manufacturer_id?: string;
  scale_id?: string;
  edition_id?: string;
  location_id?: string;
  include_descendants?: boolean;
  is_favourite?: boolean;
  sort?: string;
  limit?: number;
  offset?: number;
}

export const guestApi = {
  summary: () => fetchPublicJson<PublicSummary>('/api/public/summary'),
  cars: (params: PublicCarQuery = {}) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.diecast_manufacturer_id)
      sp.set('diecast_manufacturer_id', params.diecast_manufacturer_id);
    if (params.vehicle_manufacturer_id)
      sp.set('vehicle_manufacturer_id', params.vehicle_manufacturer_id);
    if (params.scale_id) sp.set('scale_id', params.scale_id);
    if (params.edition_id) sp.set('edition_id', params.edition_id);
    if (params.location_id) sp.set('location_id', params.location_id);
    if (params.include_descendants !== undefined) {
      sp.set('include_descendants', String(params.include_descendants));
    }
    if (params.is_favourite) sp.set('is_favourite', 'true');
    if (params.sort) sp.set('sort', params.sort);
    sp.set('limit', String(params.limit ?? 24));
    sp.set('offset', String(params.offset ?? 0));
    return fetchPublicJson<PublicCarListResponse>(`/api/public/cars?${sp.toString()}`);
  },
  car: (id: string) =>
    fetchPublicJson<PublicCarDetail>(`/api/public/cars/${encodeURIComponent(id)}`),
  locations: () => fetchPublicJson<PublicLocationSummary[]>('/api/public/locations'),
  location: (id: string) =>
    fetchPublicJson<PublicLocationDetail>(`/api/public/locations/${encodeURIComponent(id)}`),
  lookup: (code: string) =>
    fetchPublicJson<PublicLookupResponse>(`/api/public/lookup/${encodeURIComponent(code)}`),
};
