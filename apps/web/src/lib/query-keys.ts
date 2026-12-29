import type { DuplicateCarsParams, ListCarsParams } from '@castline/api-client';

export const queryKeys = {
  health: ['health'] as const,
  me: ['me'] as const,
  settings: ['settings'] as const,
  ai: {
    status: ['ai', 'status'] as const,
    models: ['ai', 'models'] as const,
  },
  aiQueue: {
    all: ['ai-queue'] as const,
    list: (status?: string) => ['ai-queue', 'list', status ?? 'all'] as const,
    detail: (id: string) => ['ai-queue', 'detail', id] as const,
  },
  cars: {
    all: ['cars'] as const,
    lists: () => [...queryKeys.cars.all, 'list'] as const,
    list: (params: ListCarsParams) => [...queryKeys.cars.lists(), params] as const,
    infinite: (params: Omit<ListCarsParams, 'offset'>) =>
      [...queryKeys.cars.all, 'infinite', params] as const,
    details: () => [...queryKeys.cars.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.cars.details(), id] as const,
    related: (id: string) => [...queryKeys.cars.detail(id), 'related'] as const,
    duplicates: (params: DuplicateCarsParams) =>
      [...queryKeys.cars.all, 'duplicates', params] as const,
  },
  customAttributes: {
    all: ['custom-attributes'] as const,
  },
  smartCollections: {
    all: ['smart-collections'] as const,
    detail: (id: string) => ['smart-collections', 'detail', id] as const,
  },
  reference: {
    all: ['reference'] as const,
    vehicleManufacturers: ['reference', 'vehicle-manufacturers'] as const,
    diecastManufacturers: ['reference', 'diecast-manufacturers'] as const,
    series: (diecastManufacturerId?: string) =>
      ['reference', 'series', diecastManufacturerId ?? 'all'] as const,
    scales: ['reference', 'scales'] as const,
    editions: ['reference', 'editions'] as const,
    categories: ['reference', 'categories'] as const,
    tags: ['reference', 'tags'] as const,
    locations: ['reference', 'locations'] as const,
  },
  locations: {
    all: ['reference', 'locations'] as const,
    stats: ['locations', 'stats'] as const,
    detail: (id: string) => ['locations', 'detail', id] as const,
    cars: (id: string, params: Record<string, unknown>) =>
      ['locations', 'cars', id, params] as const,
  },
};
