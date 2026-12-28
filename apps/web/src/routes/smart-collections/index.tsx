import { createFileRoute } from '@tanstack/react-router';
import { SmartCollectionsPage } from '@/features/smart-collections/smart-collections-page';
import { smartCollectionsQueryOptions } from '@/lib/query-options';

export const Route = createFileRoute('/smart-collections/')({
  loader: ({ context: { queryClient } }) => {
    void queryClient.prefetchQuery(smartCollectionsQueryOptions());
  },
  component: SmartCollectionsPage,
});
