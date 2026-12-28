import { createFileRoute } from '@tanstack/react-router';
import { ManagePage } from '@/features/manage/manage-page';
import {
  categoriesQueryOptions,
  customAttributesQueryOptions,
  diecastManufacturersQueryOptions,
  editionsQueryOptions,
  scalesQueryOptions,
  seriesQueryOptions,
  tagsQueryOptions,
  vehicleManufacturersQueryOptions,
} from '@/lib/query-options';

export const Route = createFileRoute('/manage')({
  loader: ({ context: { queryClient } }) => {
    void queryClient.prefetchQuery(diecastManufacturersQueryOptions());
    void queryClient.prefetchQuery(vehicleManufacturersQueryOptions());
    void queryClient.prefetchQuery(seriesQueryOptions());
    void queryClient.prefetchQuery(scalesQueryOptions());
    void queryClient.prefetchQuery(editionsQueryOptions());
    void queryClient.prefetchQuery(categoriesQueryOptions());
    void queryClient.prefetchQuery(tagsQueryOptions());
    void queryClient.prefetchQuery(customAttributesQueryOptions());
  },
  component: ManagePage,
});
