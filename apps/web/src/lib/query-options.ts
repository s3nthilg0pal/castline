import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import type {
  DuplicateCarsParams,
  ListCarsParams,
  ListLocationCarsParams,
} from '@castline/api-client';
import { api } from './api';
import { queryKeys } from './query-keys';

export const CARS_PAGE_SIZE = 36;

export const healthQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.health,
    queryFn: () => api.health.check(),
    staleTime: 30_000,
  });

export const meQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.me,
    queryFn: () => api.health.me(),
    staleTime: 5 * 60_000,
  });

export const settingsQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.settings,
    queryFn: () => api.settings.get(),
    staleTime: 60_000,
  });

export const aiStatusQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.ai.status,
    queryFn: () => api.ai.status(),
    staleTime: 5 * 60_000,
  });

export const aiModelsQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.ai.models,
    queryFn: () => api.ai.models(),
    staleTime: 60_000,
    retry: false,
  });

export const aiQueueListQueryOptions = (status?: string) =>
  queryOptions({
    queryKey: queryKeys.aiQueue.list(status),
    queryFn: () => api.aiQueue.list(status),
    refetchInterval: (query) => {
      const counts = query.state.data?.counts;
      if (counts && counts.queued + counts.processing > 0) return 3_000;
      return 30_000;
    },
  });

export const aiQueueJobQueryOptions = (id: string) =>
  queryOptions({
    queryKey: queryKeys.aiQueue.detail(id),
    queryFn: () => api.aiQueue.get(id),
    enabled: Boolean(id),
  });

export const carsInfiniteQueryOptions = (params: Omit<ListCarsParams, 'offset'>) => {
  const limit = params.limit ?? CARS_PAGE_SIZE;
  return infiniteQueryOptions({
    queryKey: queryKeys.cars.infinite({ ...params, limit }),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api.cars.list({ ...params, limit, offset: pageParam }),
    getNextPageParam: (lastPage) =>
      lastPage.has_more ? lastPage.offset + lastPage.items.length : undefined,
  });
};

export const carsListQueryOptions = (params: ListCarsParams) =>
  queryOptions({
    queryKey: queryKeys.cars.list(params),
    queryFn: () => api.cars.list(params),
  });

export const carDetailQueryOptions = (id: string) =>
  queryOptions({
    queryKey: queryKeys.cars.detail(id),
    queryFn: () => api.cars.get(id),
  });

export const relatedCarsQueryOptions = (id: string) =>
  queryOptions({
    queryKey: queryKeys.cars.related(id),
    queryFn: () => api.cars.related(id),
    staleTime: 30_000,
  });

export const customAttributesQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.customAttributes.all,
    queryFn: () => api.customAttributes.list(),
    staleTime: 60_000,
  });

export const smartCollectionsQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.smartCollections.all,
    queryFn: () => api.smartCollections.list(),
    staleTime: 30_000,
  });

export const smartCollectionDetailQueryOptions = (id: string) =>
  queryOptions({
    queryKey: queryKeys.smartCollections.detail(id),
    queryFn: () => api.smartCollections.get(id),
    staleTime: 30_000,
  });

export const duplicateCarsQueryOptions = (params: DuplicateCarsParams, enabled: boolean) =>
  queryOptions({
    queryKey: queryKeys.cars.duplicates(params),
    queryFn: () => api.cars.duplicates(params),
    enabled,
    staleTime: 10_000,
  });

export const vehicleManufacturersQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.reference.vehicleManufacturers,
    queryFn: () => api.reference.listVehicleManufacturers(),
    staleTime: 60_000,
  });

export const diecastManufacturersQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.reference.diecastManufacturers,
    queryFn: () => api.reference.listDiecastManufacturers(),
    staleTime: 60_000,
  });

export const seriesQueryOptions = (diecastManufacturerId?: string) =>
  queryOptions({
    queryKey: queryKeys.reference.series(diecastManufacturerId),
    queryFn: () => api.reference.listSeries(diecastManufacturerId),
    staleTime: 60_000,
  });

export const scalesQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.reference.scales,
    queryFn: () => api.reference.listScales(),
    staleTime: 60_000,
  });

export const editionsQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.reference.editions,
    queryFn: () => api.reference.listEditions(),
    staleTime: 60_000,
  });

export const categoriesQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.reference.categories,
    queryFn: () => api.reference.listCategories(),
    staleTime: 60_000,
  });

export const tagsQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.reference.tags,
    queryFn: () => api.reference.listTags(),
    staleTime: 60_000,
  });

export const locationsQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.reference.locations,
    queryFn: () => api.locations.list(),
    staleTime: 60_000,
  });

export const locationStatsQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.locations.stats,
    queryFn: () => api.locations.stats(),
    staleTime: 30_000,
  });

export const locationDetailQueryOptions = (id: string) =>
  queryOptions({
    queryKey: queryKeys.locations.detail(id),
    queryFn: () => api.locations.get(id),
    staleTime: 30_000,
  });

export const locationCarsQueryOptions = (id: string, params: ListLocationCarsParams) =>
  queryOptions({
    queryKey: queryKeys.locations.cars(id, params as Record<string, unknown>),
    queryFn: () => api.locations.cars(id, params),
  });
