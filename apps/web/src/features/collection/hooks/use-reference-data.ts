import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import {
  categoriesQueryOptions,
  diecastManufacturersQueryOptions,
  editionsQueryOptions,
  locationsQueryOptions,
  scalesQueryOptions,
  seriesQueryOptions,
  tagsQueryOptions,
  vehicleManufacturersQueryOptions,
} from '@/lib/query-options';

export function useReferenceData(selectedDiecastManufacturerId?: string) {
  const qc = useQueryClient();

  const vehicleManufacturers = useQuery(vehicleManufacturersQueryOptions());
  const diecastManufacturers = useQuery(diecastManufacturersQueryOptions());
  const series = useQuery(seriesQueryOptions(selectedDiecastManufacturerId || undefined));
  const scales = useQuery(scalesQueryOptions());
  const editions = useQuery(editionsQueryOptions());
  const categories = useQuery(categoriesQueryOptions());
  const tags = useQuery(tagsQueryOptions());
  const locations = useQuery(locationsQueryOptions());

  const createVehicleManufacturer = useMutation({
    mutationFn: (name: string) => api.reference.createVehicleManufacturer({ name }),
    onSuccess: (item) => {
      void qc.invalidateQueries({ queryKey: queryKeys.reference.vehicleManufacturers });
      toast.success(`Added vehicle make "${item.name}"`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createDiecastManufacturer = useMutation({
    mutationFn: (name: string) => api.reference.createDiecastManufacturer({ name }),
    onSuccess: (item) => {
      void qc.invalidateQueries({ queryKey: queryKeys.reference.diecastManufacturers });
      toast.success(`Added brand "${item.name}"`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createSeries = useMutation({
    mutationFn: (input: { diecast_manufacturer_id: string; name: string }) =>
      api.reference.createSeries(input),
    onSuccess: (item) => {
      void qc.invalidateQueries({ queryKey: ['reference', 'series'] });
      toast.success(`Added series "${item.name}"`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createScale = useMutation({
    mutationFn: (label: string) => api.reference.createScale({ label }),
    onSuccess: (item) => {
      void qc.invalidateQueries({ queryKey: queryKeys.reference.scales });
      toast.success(`Added scale "${item.label}"`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createEdition = useMutation({
    mutationFn: (name: string) => api.reference.createEdition({ name }),
    onSuccess: (item) => {
      void qc.invalidateQueries({ queryKey: queryKeys.reference.editions });
      toast.success(`Added edition "${item.name}"`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createCategory = useMutation({
    mutationFn: (name: string) => api.reference.createCategory({ name }),
    onSuccess: (item) => {
      void qc.invalidateQueries({ queryKey: queryKeys.reference.categories });
      toast.success(`Added category "${item.name}"`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createTag = useMutation({
    mutationFn: (name: string) => api.reference.createTag({ name }),
    onSuccess: (item) => {
      void qc.invalidateQueries({ queryKey: queryKeys.reference.tags });
      toast.success(`Added tag "${item.name}"`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return {
    vehicleManufacturers: vehicleManufacturers.data ?? [],
    diecastManufacturers: diecastManufacturers.data ?? [],
    series: series.data ?? [],
    scales: scales.data ?? [],
    editions: editions.data ?? [],
    categories: categories.data ?? [],
    tags: tags.data ?? [],
    locations: locations.data ?? [],
    isLoading:
      vehicleManufacturers.isLoading ||
      diecastManufacturers.isLoading ||
      scales.isLoading ||
      editions.isLoading,
    createVehicleManufacturer,
    createDiecastManufacturer,
    createSeries,
    createScale,
    createEdition,
    createCategory,
    createTag,
  };
}
