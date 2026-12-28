import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { CollectionGalleryPage } from '@/features/collection/collection-gallery-page';
import { collectionSearchSchema } from '@/features/collection/car-schema';
import { QuickAddDialog } from '@/features/collection/quick-add-dialog';
import { carsInfiniteQueryOptions } from '@/lib/query-options';

function FavouritesRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  return (
    <>
      <CollectionGalleryPage
        title="Favourites"
        description="Highlighted models from your garage"
        search={search}
        lockedFavourites
        onSearchChange={(next) => {
          void navigate({ search: () => next, replace: true });
        }}
        onOpenQuickAdd={() => setQuickAddOpen(true)}
      />
      <QuickAddDialog open={quickAddOpen} onOpenChange={setQuickAddOpen} />
    </>
  );
}

export const Route = createFileRoute('/favourites')({
  validateSearch: (raw) => collectionSearchSchema.parse(raw),
  loaderDeps: ({ search }) => ({ search }),
  loader: ({ context: { queryClient }, deps: { search } }) => {
    void queryClient.prefetchInfiniteQuery(
      carsInfiniteQueryOptions({
        ...search,
        is_favourite: true,
        sort: search.sort ?? 'created_desc',
      }),
    );
  },
  component: FavouritesRoute,
});
