import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { CarFormPage } from '@/features/collection/car-form-page';

const newCarSearchSchema = z.object({
  queueJobId: z.string().uuid().optional().catch(undefined),
});

function NewCarRoute() {
  const { queueJobId } = Route.useSearch();
  return <CarFormPage queueJobId={queueJobId} />;
}

export const Route = createFileRoute('/cars/new')({
  validateSearch: newCarSearchSchema,
  component: NewCarRoute,
});
