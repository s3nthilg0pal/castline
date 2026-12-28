import { createFileRoute } from '@tanstack/react-router';
import { StorageOverviewPage } from '@/features/storage/storage-overview-page';
import { locationsQueryOptions, locationStatsQueryOptions } from '@/lib/query-options';

export const Route = createFileRoute('/storage/')({
  loader: ({ context: { queryClient } }) => {
    void queryClient.prefetchQuery(locationsQueryOptions());
    void queryClient.prefetchQuery(locationStatsQueryOptions());
  },
  component: StorageOverviewPage,
});
