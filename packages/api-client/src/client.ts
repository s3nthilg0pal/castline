import type { components, operations } from './generated/schema';

export type ErrorDetail = components['schemas']['ErrorDetail'];
export type ErrorResponse = components['schemas']['ErrorResponse'];
export type HealthResponse = components['schemas']['HealthResponse'];
export type MeResponse = components['schemas']['MeResponse'];
export type OwnershipStatus = components['schemas']['OwnershipStatus'];
export type SortOption = components['schemas']['SortOption'];
export type TagSummary = components['schemas']['TagSummary'];
export type CarImage = components['schemas']['CarImage'];
export type CarSummary = components['schemas']['CarSummary'];
export type CarDetail = components['schemas']['CarDetail'];
export type CollectionSummary = components['schemas']['CollectionSummary'];
export type CarListResponse = components['schemas']['CarListResponse'];
export type CreateCarRequest = components['schemas']['CreateCarRequest'];
export type UpdateCarRequest = components['schemas']['UpdateCarRequest'];
export type FavouriteRequest = components['schemas']['FavouriteRequest'];
export type UpdateImageRequest = components['schemas']['UpdateImageRequest'];
export type ReorderImagesRequest = components['schemas']['ReorderImagesRequest'];
export type VehicleManufacturer = components['schemas']['VehicleManufacturer'];
export type CreateVehicleManufacturerRequest =
  components['schemas']['CreateVehicleManufacturerRequest'];
export type DiecastManufacturer = components['schemas']['DiecastManufacturer'];
export type CreateDiecastManufacturerRequest =
  components['schemas']['CreateDiecastManufacturerRequest'];
export type Series = components['schemas']['Series'];
export type CreateSeriesRequest = components['schemas']['CreateSeriesRequest'];
export type Scale = components['schemas']['Scale'];
export type CreateScaleRequest = components['schemas']['CreateScaleRequest'];
export type Edition = components['schemas']['Edition'];
export type CreateEditionRequest = components['schemas']['CreateEditionRequest'];
export type Category = components['schemas']['Category'];
export type CreateCategoryRequest = components['schemas']['CreateCategoryRequest'];
export type CreateTagRequest = components['schemas']['CreateTagRequest'];
export type LocationSummary = components['schemas']['LocationSummary'];
export type LocationAncestor = components['schemas']['LocationAncestor'];
export type LocationImage = components['schemas']['LocationImage'];
export type LocationDetail = components['schemas']['LocationDetail'];
export type LocationOverviewStats = components['schemas']['LocationOverviewStats'];
export type CreateLocationRequest = components['schemas']['CreateLocationRequest'];
export type UpdateLocationRequest = components['schemas']['UpdateLocationRequest'];
export type QrPayload = components['schemas']['QrPayload'];
export type AiStatusResponse = components['schemas']['AiStatusResponse'];
export type AiModelsResponse = components['schemas']['AiModelsResponse'];
export type AiQueueJobStatus = components['schemas']['AiQueueJobStatus'];
export type AiQueueCounts = components['schemas']['AiQueueCounts'];
export type AiQueueJobImage = components['schemas']['AiQueueJobImage'];
export type AiQueueJob = components['schemas']['AiQueueJob'];
export type AiQueueListResponse = components['schemas']['AiQueueListResponse'];
export type CarIdentifyResponse = components['schemas']['CarIdentifyResponse'];
export type WikiSearchItem = components['schemas']['WikiSearchItem'];
export type WikiSearchResponse = components['schemas']['WikiSearchResponse'];
export type ListLocationCarsParams = NonNullable<
  operations['listLocationCars']['parameters']['query']
>;
export type SettingsResponse = components['schemas']['SettingsResponse'];
export type UpdateSettingsRequest = components['schemas']['UpdateSettingsRequest'];
export type CustomAttributeType = components['schemas']['CustomAttributeType'];
export type CustomAttributeDefinition = components['schemas']['CustomAttributeDefinition'];
export type CreateCustomAttributeRequest = components['schemas']['CreateCustomAttributeRequest'];
export type UpdateCustomAttributeRequest = components['schemas']['UpdateCustomAttributeRequest'];
export type SmartCollection = components['schemas']['SmartCollection'];
export type CreateSmartCollectionRequest = components['schemas']['CreateSmartCollectionRequest'];
export type UpdateSmartCollectionRequest = components['schemas']['UpdateSmartCollectionRequest'];
export type BulkAction = components['schemas']['BulkAction'];
export type BulkCarsRequest = components['schemas']['BulkCarsRequest'];
export type BulkCarsResponse = components['schemas']['BulkCarsResponse'];
export type MergeRequest = components['schemas']['MergeRequest'];
export type UpdateVehicleManufacturerRequest =
  components['schemas']['UpdateVehicleManufacturerRequest'];
export type UpdateDiecastManufacturerRequest =
  components['schemas']['UpdateDiecastManufacturerRequest'];
export type UpdateSeriesRequest = components['schemas']['UpdateSeriesRequest'];
export type UpdateScaleRequest = components['schemas']['UpdateScaleRequest'];
export type UpdateEditionRequest = components['schemas']['UpdateEditionRequest'];
export type UpdateCategoryRequest = components['schemas']['UpdateCategoryRequest'];
export type UpdateTagRequest = components['schemas']['UpdateTagRequest'];
export type ListCarsParams = NonNullable<operations['listCars']['parameters']['query']>;
export type DuplicateCarsParams = operations['findDuplicateCars']['parameters']['query'];

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly requestId: string;
  public readonly details?: string | null;

  constructor(status: number, detail: ErrorDetail) {
    super(detail.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = detail.code;
    this.requestId = detail.request_id;
    this.details = detail.details;
  }
}

export interface ApiClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  headers?: Record<string, string>;
}

function buildQueryString(params?: Record<string, unknown>): string {
  if (!params) return '';
  const sp = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val === undefined || val === null || val === '') continue;
    sp.set(key, String(val));
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export function getCarImageUrl(
  imageId: string,
  variant: 'thumb' | 'original' = 'thumb',
  baseUrl = '',
): string {
  const prefix = baseUrl.replace(/\/$/, '');
  return `${prefix}/api/media/cars/${encodeURIComponent(imageId)}/${variant}`;
}

export function getLocationImageUrl(
  imageId: string,
  variant: 'thumb' | 'original' = 'thumb',
  baseUrl = '',
): string {
  const prefix = baseUrl.replace(/\/$/, '');
  return `${prefix}/api/media/locations/${encodeURIComponent(imageId)}/${variant}`;
}

export function getAiQueueMediaUrl(
  jobId: string,
  variant: 'thumb' | 'original' = 'thumb',
  baseUrl = '',
): string {
  const prefix = baseUrl.replace(/\/$/, '');
  return `${prefix}/api/ai/queue/${encodeURIComponent(jobId)}/media/${variant}`;
}

export function getAiQueueJobImageUrl(
  jobId: string,
  imageId: string,
  variant: 'thumb' | 'original' = 'thumb',
  baseUrl = '',
): string {
  const prefix = baseUrl.replace(/\/$/, '');
  return `${prefix}/api/ai/queue/${encodeURIComponent(jobId)}/images/${encodeURIComponent(imageId)}/${variant}`;
}

export function createApiClient(options: ApiClientOptions = {}) {
  const baseUrl = (options.baseUrl ?? '').replace(/\/$/, '');
  const fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  const defaultHeaders = options.headers ?? {};

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(defaultHeaders);
    if (init.headers) {
      const incoming = new Headers(init.headers);
      incoming.forEach((value, key) => headers.set(key, value));
    }
    if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetchImpl(`${baseUrl}${path}`, {
      ...init,
      headers,
      credentials: 'same-origin',
    });

    if (!res.ok) {
      const reqId = res.headers.get('X-Request-Id') ?? '';
      let detail: ErrorDetail = {
        code: `http_${res.status}`,
        message: res.statusText || `Request failed with status ${res.status}`,
        request_id: reqId,
      };
      try {
        const parsed = (await res.json()) as Partial<ErrorResponse>;
        if (parsed && parsed.error && typeof parsed.error.message === 'string') {
          detail = {
            code: parsed.error.code ?? detail.code,
            message: parsed.error.message,
            request_id: parsed.error.request_id ?? reqId,
            details: parsed.error.details ?? null,
          };
        }
      } catch {
        // Leave fallback error detail
      }
      throw new ApiError(res.status, detail);
    }

    if (res.status === 204) {
      return undefined as T;
    }
    return (await res.json()) as T;
  }

  return {
    health: {
      check: () => request<HealthResponse>('/api/health'),
      me: () => request<MeResponse>('/api/me'),
    },

    cars: {
      list: (params?: ListCarsParams) =>
        request<CarListResponse>(`/api/cars${buildQueryString(params as Record<string, unknown>)}`),
      get: (id: string) => request<CarDetail>(`/api/cars/${encodeURIComponent(id)}`),
      create: (body: CreateCarRequest) =>
        request<CarDetail>('/api/cars', { method: 'POST', body: JSON.stringify(body) }),
      update: (id: string, body: UpdateCarRequest) =>
        request<CarDetail>(`/api/cars/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
      duplicate: (id: string) =>
        request<CarDetail>(`/api/cars/${encodeURIComponent(id)}/duplicate`, { method: 'POST' }),
      setFavourite: (id: string, isFavourite: boolean) =>
        request<CarDetail>(`/api/cars/${encodeURIComponent(id)}/favourite`, {
          method: 'POST',
          body: JSON.stringify({ is_favourite: isFavourite } satisfies FavouriteRequest),
        }),
      archive: (id: string) =>
        request<CarDetail>(`/api/cars/${encodeURIComponent(id)}/archive`, { method: 'POST' }),
      restore: (id: string) =>
        request<CarDetail>(`/api/cars/${encodeURIComponent(id)}/restore`, { method: 'POST' }),
      remove: (id: string) =>
        request<void>(`/api/cars/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      duplicates: (params: DuplicateCarsParams) =>
        request<CarSummary[]>(
          `/api/cars/duplicates${buildQueryString(params as unknown as Record<string, unknown>)}`,
        ),
      related: (id: string) => request<CarSummary[]>(`/api/cars/${encodeURIComponent(id)}/related`),
      bulk: (body: BulkCarsRequest) =>
        request<BulkCarsResponse>('/api/cars/bulk', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      qr: (id: string) => request<QrPayload>(`/api/cars/${encodeURIComponent(id)}/qr`),
      identify: (file: File | Blob, filename?: string): Promise<CarIdentifyResponse> => {
        const form = new FormData();
        const name = filename ?? (file instanceof File ? file.name : 'car.jpg');
        form.append('file', file, name);
        return request<CarIdentifyResponse>('/api/cars/identify', {
          method: 'POST',
          body: form,
        });
      },
    },

    ai: {
      status: () => request<AiStatusResponse>('/api/ai/status'),
      models: () => request<AiModelsResponse>('/api/ai/models'),
    },

    aiQueue: {
      list: (status?: string) =>
        request<AiQueueListResponse>(`/api/ai/queue${buildQueryString({ status })}`),
      get: (id: string) => request<AiQueueJob>(`/api/ai/queue/${encodeURIComponent(id)}`),
      enqueue: (
        input: File | Blob | Array<{ file: File | Blob; filename?: string }>,
        opts?: {
          filename?: string;
          defaultLocationId?: string;
          isPublic?: boolean;
          onProgress?: (pct: number) => void;
        },
      ): Promise<AiQueueJob> => {
        const fd = new FormData();
        if (Array.isArray(input)) {
          for (const item of input) {
            fd.append('file', item.file, item.filename ?? 'photo.jpg');
          }
        } else {
          fd.append('file', input, opts?.filename ?? 'photo.jpg');
        }
        if (opts?.defaultLocationId) {
          fd.append('default_location_id', opts.defaultLocationId);
        }
        if (opts?.isPublic !== undefined) {
          fd.append('is_public', opts.isPublic ? 'true' : 'false');
        }
        return new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', `${baseUrl}/api/ai/queue`);
          for (const [k, v] of Object.entries(options.headers ?? {})) {
            xhr.setRequestHeader(k, v);
          }
          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable && opts?.onProgress) {
              opts.onProgress(Math.round((ev.loaded / ev.total) * 100));
            }
          };
          xhr.onload = () => {
            let parsed: unknown = null;
            try {
              parsed = xhr.responseText ? JSON.parse(xhr.responseText) : null;
            } catch {
              parsed = null;
            }
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve(parsed as AiQueueJob);
              return;
            }
            const err = (parsed as ErrorResponse | null)?.error;
            if (err) {
              reject(new ApiError(xhr.status, err));
            } else {
              reject(
                new ApiError(xhr.status, {
                  code: 'upload_failed',
                  message: `Queue upload failed with HTTP ${xhr.status}`,
                  request_id: '',
                }),
              );
            }
          };
          xhr.onerror = () =>
            reject(
              new ApiError(0, {
                code: 'network_error',
                message: 'Network error while queueing photo',
                request_id: '',
              }),
            );
          xhr.send(fd);
        });
      },
      approve: (id: string, body: CreateCarRequest) =>
        request<CarDetail>(`/api/ai/queue/${encodeURIComponent(id)}/approve`, {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      retry: (id: string) =>
        request<AiQueueJob>(`/api/ai/queue/${encodeURIComponent(id)}/retry`, {
          method: 'POST',
        }),
      remove: (id: string) =>
        request<void>(`/api/ai/queue/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        }),
    },

    wiki: {
      searchHotWheels: (q: string) =>
        request<WikiSearchResponse>(`/api/wiki/hotwheels?q=${encodeURIComponent(q)}`),
      searchMatchbox: (q: string) =>
        request<WikiSearchResponse>(`/api/wiki/matchbox?q=${encodeURIComponent(q)}`),
    },

    locations: {
      list: () => request<LocationSummary[]>('/api/locations'),
      stats: () => request<LocationOverviewStats>('/api/locations/stats'),
      get: (id: string) => request<LocationDetail>(`/api/locations/${encodeURIComponent(id)}`),
      create: (body: CreateLocationRequest) =>
        request<LocationDetail>('/api/locations', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      update: (id: string, body: UpdateLocationRequest) =>
        request<LocationDetail>(`/api/locations/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
      remove: (id: string, opts?: { unassignCars?: boolean }) =>
        request<void>(
          `/api/locations/${encodeURIComponent(id)}${buildQueryString(
            opts?.unassignCars ? { unassign_cars: true } : undefined,
          )}`,
          { method: 'DELETE' },
        ),
      cars: (id: string, params?: ListLocationCarsParams) =>
        request<CarListResponse>(
          `/api/locations/${encodeURIComponent(id)}/cars${buildQueryString(params as Record<string, unknown>)}`,
        ),
      qr: (id: string) => request<QrPayload>(`/api/locations/${encodeURIComponent(id)}/qr`),
      uploadImage: (
        locationId: string,
        file: File | Blob,
        opts?: { isPrimary?: boolean; filename?: string; onProgress?: (pct: number) => void },
      ): Promise<LocationImage> => {
        const form = new FormData();
        const name = opts?.filename ?? (file instanceof File ? file.name : 'upload.jpg');
        form.append('file', file, name);
        if (opts?.isPrimary) form.append('is_primary', 'true');
        const url = `${baseUrl}/api/locations/${encodeURIComponent(locationId)}/images`;
        if (opts?.onProgress && typeof XMLHttpRequest !== 'undefined') {
          const onProgress = opts.onProgress;
          return new Promise<LocationImage>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open('POST', url, true);
            xhr.withCredentials = true;
            for (const [k, v] of Object.entries(defaultHeaders)) {
              xhr.setRequestHeader(k, v);
            }
            xhr.upload.onprogress = (ev) => {
              if (ev.lengthComputable && ev.total > 0) {
                onProgress(Math.round((ev.loaded / ev.total) * 100));
              }
            };
            xhr.onload = () => {
              if (xhr.status >= 200 && xhr.status < 300) {
                resolve(JSON.parse(xhr.responseText) as LocationImage);
              } else {
                const reqId = xhr.getResponseHeader('X-Request-Id') ?? '';
                let detail: ErrorDetail = {
                  code: `http_${xhr.status}`,
                  message: xhr.statusText || `Upload failed (${xhr.status})`,
                  request_id: reqId,
                };
                try {
                  const parsed = JSON.parse(xhr.responseText) as Partial<ErrorResponse>;
                  if (parsed?.error?.message) detail = parsed.error;
                } catch {
                  // Fallback error detail
                }
                reject(new ApiError(xhr.status, detail));
              }
            };
            xhr.onerror = () =>
              reject(
                new ApiError(0, {
                  code: 'network_error',
                  message: 'Network error during image upload',
                  request_id: '',
                }),
              );
            xhr.send(form);
          });
        }
        return request<LocationImage>(`/api/locations/${encodeURIComponent(locationId)}/images`, {
          method: 'POST',
          body: form,
        });
      },
      updateImage: (locationId: string, imageId: string, body: UpdateImageRequest) =>
        request<LocationImage>(
          `/api/locations/${encodeURIComponent(locationId)}/images/${encodeURIComponent(imageId)}`,
          { method: 'PATCH', body: JSON.stringify(body) },
        ),
      removeImage: (locationId: string, imageId: string) =>
        request<void>(
          `/api/locations/${encodeURIComponent(locationId)}/images/${encodeURIComponent(imageId)}`,
          { method: 'DELETE' },
        ),
    },

    lookup: {
      resolve: (code: string) => request<QrPayload>(`/api/lookup/${encodeURIComponent(code)}`),
    },

    carImages: {
      upload: (
        carId: string,
        file: File | Blob,
        opts?: { isPrimary?: boolean; filename?: string; onProgress?: (pct: number) => void },
      ): Promise<CarImage> => {
        const form = new FormData();
        const name = opts?.filename ?? (file instanceof File ? file.name : 'upload.jpg');
        form.append('file', file, name);
        if (opts?.isPrimary) {
          form.append('is_primary', 'true');
        }
        const url = `${baseUrl}/api/cars/${encodeURIComponent(carId)}/images`;

        // Use XMLHttpRequest when progress tracking is requested and available
        if (opts?.onProgress && typeof XMLHttpRequest !== 'undefined') {
          const onProgress = opts.onProgress;
          return new Promise<CarImage>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open('POST', url, true);
            xhr.withCredentials = true;
            for (const [k, v] of Object.entries(defaultHeaders)) {
              xhr.setRequestHeader(k, v);
            }
            xhr.upload.onprogress = (ev) => {
              if (ev.lengthComputable && ev.total > 0) {
                onProgress(Math.round((ev.loaded / ev.total) * 100));
              }
            };
            xhr.onload = () => {
              if (xhr.status >= 200 && xhr.status < 300) {
                try {
                  resolve(JSON.parse(xhr.responseText) as CarImage);
                } catch {
                  reject(
                    new ApiError(xhr.status, {
                      code: 'invalid_response',
                      message: 'Invalid JSON returned from image upload',
                      request_id: xhr.getResponseHeader('X-Request-Id') ?? '',
                    }),
                  );
                }
              } else {
                const reqId = xhr.getResponseHeader('X-Request-Id') ?? '';
                let detail: ErrorDetail = {
                  code: `http_${xhr.status}`,
                  message: xhr.statusText || `Upload failed (${xhr.status})`,
                  request_id: reqId,
                };
                try {
                  const parsed = JSON.parse(xhr.responseText) as Partial<ErrorResponse>;
                  if (parsed?.error?.message) {
                    detail = parsed.error;
                  }
                } catch {
                  // Fallback error detail
                }
                reject(new ApiError(xhr.status, detail));
              }
            };
            xhr.onerror = () => {
              reject(
                new ApiError(0, {
                  code: 'network_error',
                  message: 'Network error during image upload',
                  request_id: '',
                }),
              );
            };
            xhr.send(form);
          });
        }

        return request<CarImage>(`/api/cars/${encodeURIComponent(carId)}/images`, {
          method: 'POST',
          body: form,
        });
      },

      update: (carId: string, imageId: string, body: UpdateImageRequest) =>
        request<CarImage>(
          `/api/cars/${encodeURIComponent(carId)}/images/${encodeURIComponent(imageId)}`,
          { method: 'PATCH', body: JSON.stringify(body) },
        ),

      reorder: (carId: string, imageIds: string[]) =>
        request<CarImage[]>(`/api/cars/${encodeURIComponent(carId)}/images/reorder`, {
          method: 'PUT',
          body: JSON.stringify({ image_ids: imageIds } satisfies ReorderImagesRequest),
        }),

      remove: (carId: string, imageId: string) =>
        request<void>(
          `/api/cars/${encodeURIComponent(carId)}/images/${encodeURIComponent(imageId)}`,
          { method: 'DELETE' },
        ),
    },

    reference: {
      listVehicleManufacturers: () => request<VehicleManufacturer[]>('/api/manufacturers/vehicles'),
      createVehicleManufacturer: (body: CreateVehicleManufacturerRequest) =>
        request<VehicleManufacturer>('/api/manufacturers/vehicles', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      updateVehicleManufacturer: (id: string, body: UpdateVehicleManufacturerRequest) =>
        request<VehicleManufacturer>(`/api/manufacturers/vehicles/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
      deleteVehicleManufacturer: (id: string) =>
        request<void>(`/api/manufacturers/vehicles/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        }),
      mergeVehicleManufacturers: (body: MergeRequest) =>
        request<VehicleManufacturer>('/api/manufacturers/vehicles/merge', {
          method: 'POST',
          body: JSON.stringify(body),
        }),

      listDiecastManufacturers: () => request<DiecastManufacturer[]>('/api/manufacturers/diecast'),
      createDiecastManufacturer: (body: CreateDiecastManufacturerRequest) =>
        request<DiecastManufacturer>('/api/manufacturers/diecast', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      updateDiecastManufacturer: (id: string, body: UpdateDiecastManufacturerRequest) =>
        request<DiecastManufacturer>(`/api/manufacturers/diecast/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
      deleteDiecastManufacturer: (id: string) =>
        request<void>(`/api/manufacturers/diecast/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        }),
      mergeDiecastManufacturers: (body: MergeRequest) =>
        request<DiecastManufacturer>('/api/manufacturers/diecast/merge', {
          method: 'POST',
          body: JSON.stringify(body),
        }),

      listSeries: (diecastManufacturerId?: string) =>
        request<Series[]>(
          `/api/series${buildQueryString({ diecast_manufacturer_id: diecastManufacturerId })}`,
        ),
      createSeries: (body: CreateSeriesRequest) =>
        request<Series>('/api/series', { method: 'POST', body: JSON.stringify(body) }),
      updateSeries: (id: string, body: UpdateSeriesRequest) =>
        request<Series>(`/api/series/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
      deleteSeries: (id: string) =>
        request<void>(`/api/series/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      mergeSeries: (body: MergeRequest) =>
        request<Series>('/api/series/merge', {
          method: 'POST',
          body: JSON.stringify(body),
        }),

      listScales: () => request<Scale[]>('/api/scales'),
      createScale: (body: CreateScaleRequest) =>
        request<Scale>('/api/scales', { method: 'POST', body: JSON.stringify(body) }),
      updateScale: (id: string, body: UpdateScaleRequest) =>
        request<Scale>(`/api/scales/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
      deleteScale: (id: string) =>
        request<void>(`/api/scales/${encodeURIComponent(id)}`, { method: 'DELETE' }),

      listEditions: () => request<Edition[]>('/api/editions'),
      createEdition: (body: CreateEditionRequest) =>
        request<Edition>('/api/editions', { method: 'POST', body: JSON.stringify(body) }),
      updateEdition: (id: string, body: UpdateEditionRequest) =>
        request<Edition>(`/api/editions/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
      deleteEdition: (id: string) =>
        request<void>(`/api/editions/${encodeURIComponent(id)}`, { method: 'DELETE' }),

      listCategories: () => request<Category[]>('/api/categories'),
      createCategory: (body: CreateCategoryRequest) =>
        request<Category>('/api/categories', { method: 'POST', body: JSON.stringify(body) }),
      updateCategory: (id: string, body: UpdateCategoryRequest) =>
        request<Category>(`/api/categories/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
      deleteCategory: (id: string) =>
        request<void>(`/api/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }),

      listTags: () => request<TagSummary[]>('/api/tags'),
      createTag: (body: CreateTagRequest) =>
        request<TagSummary>('/api/tags', { method: 'POST', body: JSON.stringify(body) }),
      updateTag: (id: string, body: UpdateTagRequest) =>
        request<TagSummary>(`/api/tags/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
      deleteTag: (id: string) =>
        request<void>(`/api/tags/${encodeURIComponent(id)}`, { method: 'DELETE' }),

      listLocations: () => request<LocationSummary[]>('/api/locations'),
    },

    customAttributes: {
      list: () => request<CustomAttributeDefinition[]>('/api/custom-attributes'),
      create: (body: CreateCustomAttributeRequest) =>
        request<CustomAttributeDefinition>('/api/custom-attributes', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      update: (id: string, body: UpdateCustomAttributeRequest) =>
        request<CustomAttributeDefinition>(`/api/custom-attributes/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
      remove: (id: string) =>
        request<void>(`/api/custom-attributes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    },

    smartCollections: {
      list: () => request<SmartCollection[]>('/api/smart-collections'),
      get: (id: string) =>
        request<SmartCollection>(`/api/smart-collections/${encodeURIComponent(id)}`),
      create: (body: CreateSmartCollectionRequest) =>
        request<SmartCollection>('/api/smart-collections', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      update: (id: string, body: UpdateSmartCollectionRequest) =>
        request<SmartCollection>(`/api/smart-collections/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
      remove: (id: string) =>
        request<void>(`/api/smart-collections/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    },

    settings: {
      get: () => request<SettingsResponse>('/api/settings'),
      update: (body: UpdateSettingsRequest) =>
        request<SettingsResponse>('/api/settings', {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
