import { createFileRoute } from '@tanstack/react-router';
import { CarDetailPage } from '@/features/collection/car-detail-page';
import { carDetailQueryOptions } from '@/lib/query-options';
import { Skeleton } from '@/components/ui/skeleton';

function CarDetailPending() {
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Skeleton className="aspect-[4/3] w-full rounded-xl lg:col-span-7" />
        <div className="space-y-4 lg:col-span-5">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-48 w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}

function CarDetailRoute() {
  const { carId } = Route.useParams();
  return <CarDetailPage carId={carId} />;
}

export const Route = createFileRoute('/cars/$carId/')({
  loader: ({ context: { queryClient }, params: { carId } }) =>
    queryClient.ensureQueryData(carDetailQueryOptions(carId)),
  pendingComponent: CarDetailPending,
  component: CarDetailRoute,
});
