import { z } from 'zod';
import type { CreateCarRequest, SortOption, UpdateCarRequest } from '@castline/api-client';

export const OWNERSHIP_STATUSES = ['owned', 'lent', 'sold', 'gifted', 'archived'] as const;

export const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: 'created_desc', label: 'Recently added' },
  { value: 'updated_desc', label: 'Recently modified' },
  { value: 'model_asc', label: 'Vehicle name (A–Z)' },
  { value: 'model_desc', label: 'Vehicle name (Z–A)' },
  { value: 'vehicle_mfr_asc', label: 'Vehicle make (A–Z)' },
  { value: 'diecast_mfr_asc', label: 'Brand (A–Z)' },
  { value: 'release_year_desc', label: 'Release year (newest)' },
  { value: 'release_year_asc', label: 'Release year (oldest)' },
  { value: 'purchase_date_desc', label: 'Purchase date (newest)' },
  { value: 'purchase_date_asc', label: 'Purchase date (oldest)' },
  { value: 'purchase_price_desc', label: 'Purchase price (high)' },
  { value: 'purchase_price_asc', label: 'Purchase price (low)' },
];

export const collectionSearchSchema = z.object({
  q: z.string().optional(),
  vehicle_manufacturer_id: z.string().optional(),
  diecast_manufacturer_id: z.string().optional(),
  scale_id: z.string().optional(),
  series_id: z.string().optional(),
  edition_id: z.string().optional(),
  category_id: z.string().optional(),
  location_id: z.string().optional(),
  tag_id: z.string().optional(),
  colour: z.string().optional(),
  vehicle_condition: z.string().optional(),
  packaging_condition: z.string().optional(),
  ownership_status: z.enum(OWNERSHIP_STATUSES).optional(),
  release_year: z.coerce.number().int().optional(),
  purchase_date_from: z.string().optional(),
  purchase_date_to: z.string().optional(),
  is_favourite: z.preprocess(
    (v) => (v === 'true' || v === true ? true : v === 'false' || v === false ? false : undefined),
    z.boolean().optional(),
  ),
  include_archived: z.preprocess(
    (v) => (v === 'true' || v === true ? true : undefined),
    z.boolean().optional(),
  ),
  archived_only: z.preprocess(
    (v) => (v === 'true' || v === true ? true : undefined),
    z.boolean().optional(),
  ),
  has_images: z.preprocess(
    (v) => (v === 'true' || v === true ? true : v === 'false' || v === false ? false : undefined),
    z.boolean().optional(),
  ),
  unassigned: z.preprocess(
    (v) => (v === 'true' || v === true ? true : undefined),
    z.boolean().optional(),
  ),
  sort: z
    .enum([
      'created_desc',
      'created_asc',
      'updated_desc',
      'updated_asc',
      'model_asc',
      'model_desc',
      'vehicle_mfr_asc',
      'vehicle_mfr_desc',
      'diecast_mfr_asc',
      'diecast_mfr_desc',
      'release_year_desc',
      'release_year_asc',
      'purchase_date_desc',
      'purchase_date_asc',
      'purchase_price_desc',
      'purchase_price_asc',
    ])
    .optional(),
});

export type CollectionSearch = z.infer<typeof collectionSearchSchema>;

export const carFormSchema = z.object({
  vehicle_model: z.string().trim().min(1, 'Vehicle model is required'),
  diecast_manufacturer_id: z.string().trim().min(1, 'Diecast manufacturer is required'),
  vehicle_manufacturer_id: z.string().optional(),
  vehicle_generation: z.string().optional(),
  vehicle_year: z
    .string()
    .optional()
    .refine(
      (v) => !v || (/^\d{4}$/.test(v.trim()) && Number(v) >= 1880 && Number(v) <= 2100),
      'Enter a year between 1880 and 2100',
    ),
  category_id: z.string().optional(),
  colour: z.string().optional(),
  livery: z.string().optional(),
  country_of_origin: z.string().optional(),
  scale_id: z.string().optional(),
  series_id: z.string().optional(),
  casting_number: z.string().optional(),
  product_number: z.string().optional(),
  release_year: z
    .string()
    .optional()
    .refine(
      (v) => !v || (/^\d{4}$/.test(v.trim()) && Number(v) >= 1900 && Number(v) <= 2100),
      'Enter a year between 1900 and 2100',
    ),
  edition_id: z.string().optional(),
  variant: z.string().optional(),
  material: z.string().optional(),
  production_quantity: z
    .string()
    .optional()
    .refine(
      (v) => !v || (/^\d+$/.test(v.trim()) && Number(v) > 0),
      'Must be a positive whole number',
    ),
  production_number: z
    .string()
    .optional()
    .refine(
      (v) => !v || (/^\d+$/.test(v.trim()) && Number(v) > 0),
      'Must be a positive whole number',
    ),
  packaging_type: z.string().optional(),
  quantity: z
    .string()
    .refine((v) => /^\d+$/.test(v.trim()) && Number(v) >= 0, 'Must be 0 or greater'),
  purchase_date: z
    .string()
    .optional()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v.trim()), 'Use YYYY-MM-DD format'),
  purchase_price: z
    .string()
    .optional()
    .refine((v) => !v || /^\d+(\.\d{1,2})?$/.test(v.trim()), 'Enter a non-negative price'),
  purchase_currency: z
    .string()
    .trim()
    .regex(/^[A-Z]{3}$/, 'Use a 3-letter uppercase ISO code (e.g. NZD)'),
  purchased_from: z.string().optional(),
  vehicle_condition: z.string().optional(),
  packaging_condition: z.string().optional(),
  ownership_status: z.enum(OWNERSHIP_STATUSES),
  location_id: z.string().optional(),
  notes: z.string().optional(),
  reference_links_text: z.string().optional(),
  is_favourite: z.boolean(),
  is_public: z.boolean(),
  tag_ids: z.array(z.string()),
  custom_attributes: z
    .record(
      z.string(),
      z.union([z.string(), z.number(), z.boolean(), z.array(z.string()), z.null()]),
    )
    .optional(),
});

export type CarFormValues = z.infer<typeof carFormSchema>;

export function emptyCarFormValues(defaults?: {
  diecast_manufacturer_id?: string;
  scale_id?: string;
  purchase_currency?: string;
}): CarFormValues {
  return {
    vehicle_model: '',
    diecast_manufacturer_id: defaults?.diecast_manufacturer_id ?? '',
    vehicle_manufacturer_id: '',
    vehicle_generation: '',
    vehicle_year: '',
    category_id: '',
    colour: '',
    livery: '',
    country_of_origin: '',
    scale_id: defaults?.scale_id ?? '',
    series_id: '',
    casting_number: '',
    product_number: '',
    release_year: '',
    edition_id: '',
    variant: '',
    material: '',
    production_quantity: '',
    production_number: '',
    packaging_type: '',
    quantity: '1',
    purchase_date: '',
    purchase_price: '',
    purchase_currency: defaults?.purchase_currency ?? 'NZD',
    purchased_from: '',
    vehicle_condition: '',
    packaging_condition: '',
    ownership_status: 'owned',
    location_id: '',
    notes: '',
    reference_links_text: '',
    is_favourite: false,
    is_public: true,
    tag_ids: [],
    custom_attributes: {},
  };
}

function serializeAttrs(values?: CarFormValues['custom_attributes']): string {
  if (!values) return '{}';
  const cleaned: Record<string, string | number | boolean | string[]> = {};
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v) && v.length === 0) continue;
    cleaned[k] = v;
  }
  return JSON.stringify(cleaned);
}

export function carFormToCreatePayload(values: CarFormValues): CreateCarRequest {
  const links = (values.reference_links_text ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  return {
    vehicle_model: values.vehicle_model.trim(),
    diecast_manufacturer_id: values.diecast_manufacturer_id.trim(),
    vehicle_manufacturer_id: values.vehicle_manufacturer_id?.trim() || null,
    vehicle_generation: values.vehicle_generation?.trim() || null,
    vehicle_year: values.vehicle_year?.trim() ? Number(values.vehicle_year.trim()) : null,
    category_id: values.category_id?.trim() || null,
    colour: values.colour?.trim() || null,
    livery: values.livery?.trim() || null,
    country_of_origin: values.country_of_origin?.trim() || null,
    scale_id: values.scale_id?.trim() || null,
    series_id: values.series_id?.trim() || null,
    casting_number: values.casting_number?.trim() || null,
    product_number: values.product_number?.trim() || null,
    release_year: values.release_year?.trim() ? Number(values.release_year.trim()) : null,
    edition_id: values.edition_id?.trim() || null,
    variant: values.variant?.trim() || null,
    material: values.material?.trim() || null,
    production_quantity: values.production_quantity?.trim()
      ? Number(values.production_quantity.trim())
      : null,
    production_number: values.production_number?.trim()
      ? Number(values.production_number.trim())
      : null,
    packaging_type: values.packaging_type?.trim() || null,
    quantity: Number(values.quantity || '1'),
    purchase_date: values.purchase_date?.trim() || null,
    purchase_price: values.purchase_price?.trim() || null,
    purchase_currency: values.purchase_currency.trim().toUpperCase() || 'NZD',
    purchased_from: values.purchased_from?.trim() || null,
    vehicle_condition: values.vehicle_condition?.trim() || null,
    packaging_condition: values.packaging_condition?.trim() || null,
    ownership_status: values.ownership_status,
    location_id: values.location_id?.trim() || null,
    notes: values.notes?.trim() || null,
    reference_links: JSON.stringify(links),
    custom_attributes: serializeAttrs(values.custom_attributes),
    is_favourite: values.is_favourite,
    is_public: values.is_public,
    tag_ids: values.tag_ids,
  };
}

export function carFormToUpdatePayload(values: CarFormValues): UpdateCarRequest {
  const links = (values.reference_links_text ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  return {
    vehicle_model: values.vehicle_model.trim(),
    diecast_manufacturer_id: values.diecast_manufacturer_id.trim(),
    vehicle_manufacturer_id: values.vehicle_manufacturer_id?.trim() ?? '',
    vehicle_generation: values.vehicle_generation?.trim() ?? '',
    vehicle_year: values.vehicle_year?.trim() ? Number(values.vehicle_year.trim()) : null,
    category_id: values.category_id?.trim() ?? '',
    colour: values.colour?.trim() ?? '',
    livery: values.livery?.trim() ?? '',
    country_of_origin: values.country_of_origin?.trim() ?? '',
    scale_id: values.scale_id?.trim() ?? '',
    series_id: values.series_id?.trim() ?? '',
    casting_number: values.casting_number?.trim() ?? '',
    product_number: values.product_number?.trim() ?? '',
    release_year: values.release_year?.trim() ? Number(values.release_year.trim()) : null,
    edition_id: values.edition_id?.trim() ?? '',
    variant: values.variant?.trim() ?? '',
    material: values.material?.trim() ?? '',
    production_quantity: values.production_quantity?.trim()
      ? Number(values.production_quantity.trim())
      : null,
    production_number: values.production_number?.trim()
      ? Number(values.production_number.trim())
      : null,
    packaging_type: values.packaging_type?.trim() ?? '',
    quantity: Number(values.quantity || '1'),
    purchase_date: values.purchase_date?.trim() ?? '',
    purchase_price: values.purchase_price?.trim() ?? '',
    purchase_currency: values.purchase_currency.trim().toUpperCase() || 'NZD',
    purchased_from: values.purchased_from?.trim() ?? '',
    vehicle_condition: values.vehicle_condition?.trim() ?? '',
    packaging_condition: values.packaging_condition?.trim() ?? '',
    ownership_status: values.ownership_status,
    location_id: values.location_id?.trim() ?? '',
    notes: values.notes?.trim() ?? '',
    reference_links: JSON.stringify(links),
    custom_attributes: serializeAttrs(values.custom_attributes),
    is_favourite: values.is_favourite,
    is_public: values.is_public,
    tag_ids: values.tag_ids,
  };
}
