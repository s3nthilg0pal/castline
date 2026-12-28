import { createFileRoute } from '@tanstack/react-router';
import { CarFormPage } from '@/features/collection/car-form-page';

export const Route = createFileRoute('/cars/new')({
  component: () => <CarFormPage />,
});
