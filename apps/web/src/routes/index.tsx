import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { CollectionGalleryPage } from '@/features/collection/collection-gallery-page';
import { collectionSearchSchema } from '@/features/collection/car-schema';
import { QuickAddDialog } from '@/features/collection/quick-add-dialog';
import {
  carsInfiniteQueryOptions,
  diecastManufacturersQueryOptions,
  editionsQueryOptions,
  scalesQueryOptions,
  vehicleManufacturersQueryOptions,
} from '@/lib/query-options';

function GarageRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  return (
    <>
      <CollectionGalleryPage
        title="My Garage"
        description="Your personal diecast archive"
        search={search}
        onSearchChange={(next) => {
          void navigate({ search: () => next, replace: true });
        }}
        onOpenQuickAdd={() => setQuickAddOpen(true)}
      />
      <QuickAddDialog open={quickAddOpen} onOpenChange={setQuickAddOpen} />
    </>
  );
}

export const Route = createFileRoute('/')({
  validateSearch: (raw) => collectionSearchSchema.parse(raw),
  loaderDeps: ({ search }) => ({ search }),
  loader: ({ context: { queryClient }, deps: { search } }) => {
    void queryClient.prefetchQuery(diecastManufacturersQueryOptions());
    void queryClient.prefetchQuery(vehicleManufacturersQueryOptions());
    void queryClient.prefetchQuery(scalesQueryOptions());
    void queryClient.prefetchQuery(editionsQueryOptions());
    void queryClient.prefetchInfiniteQuery(
      carsInfiniteQueryOptions({ ...search, sort: search.sort ?? 'created_desc' }),
    );
  },
  component: GarageRoute,
});
