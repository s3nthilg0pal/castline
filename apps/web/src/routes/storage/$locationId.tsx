import { createFileRoute } from '@tanstack/react-router';
import { LocationDetailPage } from '@/features/storage/location-detail-page';
import { locationDetailQueryOptions, locationsQueryOptions } from '@/lib/query-options';

function LocationDetailRoute() {
  const { locationId } = Route.useParams();
  return <LocationDetailPage locationId={locationId} />;
}

export const Route = createFileRoute('/storage/$locationId')({
  loader: ({ context: { queryClient }, params: { locationId } }) => {
    void queryClient.prefetchQuery(locationsQueryOptions());
    return queryClient.ensureQueryData(locationDetailQueryOptions(locationId));
  },
  component: LocationDetailRoute,
});
