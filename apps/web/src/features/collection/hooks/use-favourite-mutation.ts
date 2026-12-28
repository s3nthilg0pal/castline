import { type InfiniteData, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CarDetail, CarListResponse } from '@castline/api-client';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';

export function useFavouriteMutation() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ id, isFavourite }: { id: string; isFavourite: boolean }) =>
      api.cars.setFavourite(id, isFavourite),
    onMutate: async ({ id, isFavourite }) => {
      await qc.cancelQueries({ queryKey: queryKeys.cars.all });

      const prevDetail = qc.getQueryData<CarDetail>(queryKeys.cars.detail(id));
      const prevInfinite = qc.getQueriesData<InfiniteData<CarListResponse>>({
        queryKey: ['cars', 'infinite'],
      });

      if (prevDetail) {
        qc.setQueryData<CarDetail>(queryKeys.cars.detail(id), {
          ...prevDetail,
          is_favourite: isFavourite,
        });
      }

      for (const [key, data] of prevInfinite) {
        if (!data) continue;
        qc.setQueryData<InfiniteData<CarListResponse>>(key, {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.map((item) =>
              item.id === id ? { ...item, is_favourite: isFavourite } : item,
            ),
          })),
        });
      }

      return { prevDetail, prevInfinite };
    },
    onError: (err: Error, { id }, ctx) => {
      if (ctx?.prevDetail) {
        qc.setQueryData(queryKeys.cars.detail(id), ctx.prevDetail);
      }
      if (ctx?.prevInfinite) {
        for (const [key, data] of ctx.prevInfinite) {
          qc.setQueryData(key, data);
        }
      }
      toast.error(`Could not update favourite: ${err.message}`);
    },
    onSettled: (_data, _err, { id }) => {
      void qc.invalidateQueries({ queryKey: queryKeys.cars.detail(id) });
      void qc.invalidateQueries({ queryKey: ['cars', 'infinite'] });
    },
  });
}
