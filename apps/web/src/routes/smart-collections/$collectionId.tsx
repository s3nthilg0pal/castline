import { useMemo, useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ArrowLeft } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { CollectionGalleryPage } from '@/features/collection/collection-gallery-page';
import { collectionSearchSchema, type CollectionSearch } from '@/features/collection/car-schema';
import { useReferenceData } from '@/features/collection/hooks/use-reference-data';
import { QuickAddDialog } from '@/features/collection/quick-add-dialog';
import { parseSmartCollectionFilters } from '@/features/smart-collections/parse-smart-filters';
import { smartCollectionDetailQueryOptions } from '@/lib/query-options';

function SmartCollectionDetailRoute() {
  const { collectionId } = Route.useParams();
  const routeSearch = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: collection } = useSuspenseQuery(smartCollectionDetailQueryOptions(collectionId));
  const ref = useReferenceData();
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const parsed = useMemo(
    () => parseSmartCollectionFilters(collection.filters, ref),
    [collection.filters, ref],
  );

  const effectiveSearch: CollectionSearch = useMemo(
    () => ({ ...parsed.search, ...routeSearch }),
    [parsed.search, routeSearch],
  );

  return (
    <>
      <div className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6 lg:px-8">
        <Button variant="ghost" size="sm" className="-ml-2" asChild>
          <Link to="/smart-collections">
            <ArrowLeft size={14} />
            Smart collections
          </Link>
        </Button>
        {parsed.note && (
          <p className="mt-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            {parsed.note}
          </p>
        )}
      </div>

      <CollectionGalleryPage
        title={collection.name}
        description={collection.description ?? undefined}
        search={effectiveSearch}
        hideSaveSmartCollection
        onSearchChange={(next) => {
          void navigate({ search: () => next, replace: true });
        }}
        onOpenQuickAdd={() => setQuickAddOpen(true)}
      />
      <QuickAddDialog open={quickAddOpen} onOpenChange={setQuickAddOpen} />
    </>
  );
}

export const Route = createFileRoute('/smart-collections/$collectionId')({
  validateSearch: (raw) => collectionSearchSchema.parse(raw),
  loader: ({ context: { queryClient }, params: { collectionId } }) =>
    queryClient.ensureQueryData(smartCollectionDetailQueryOptions(collectionId)),
  component: SmartCollectionDetailRoute,
});
