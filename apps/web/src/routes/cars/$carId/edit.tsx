import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { CarFormPage } from '@/features/collection/car-form-page';
import { carDetailQueryOptions } from '@/lib/query-options';

function EditCarRoute() {
  const { carId } = Route.useParams();
  const { data: car } = useSuspenseQuery(carDetailQueryOptions(carId));
  return <CarFormPage existing={car} />;
}

export const Route = createFileRoute('/cars/$carId/edit')({
  loader: ({ context: { queryClient }, params: { carId } }) =>
    queryClient.ensureQueryData(carDetailQueryOptions(carId)),
  component: EditCarRoute,
});
