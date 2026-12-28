import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { LocationSummary } from '@castline/api-client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Combobox } from '@/components/shared/combobox';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { getValidParentOptions } from './storage-utils';

export interface MoveLocationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locations: LocationSummary[];
  /** When set, moves this location inside the chosen parent (empty = root). */
  movingLocation?: LocationSummary | null;
  /** When set, relocates these car IDs into the chosen location (empty = unassigned). */
  carIds?: string[];
  currentLocationId?: string | null;
  title?: string;
  onMoved?: () => void;
}

export function MoveLocationDialog({
  open,
  onOpenChange,
  locations,
  movingLocation,
  carIds,
  currentLocationId,
  title,
  onMoved,
}: MoveLocationDialogProps) {
  const qc = useQueryClient();
  const [destinationId, setDestinationId] = useState('');

  useEffect(() => {
    if (!open) return;
    if (movingLocation) setDestinationId(movingLocation.parent_id ?? '');
    else setDestinationId(currentLocationId ?? '');
  }, [open, movingLocation, currentLocationId]);

  const isMovingLocation = Boolean(movingLocation);
  const options = (
    isMovingLocation ? getValidParentOptions(locations, movingLocation?.id) : locations
  ).map((l) => ({
    value: l.id,
    label: l.name,
    sublabel: l.location_type,
  }));

  const moveMutation = useMutation({
    mutationFn: async () => {
      if (movingLocation) {
        return api.locations.update(movingLocation.id, { parent_id: destinationId });
      }
      const ids = carIds ?? [];
      if (ids.length === 1 && ids[0]) {
        return api.cars.update(ids[0], { location_id: destinationId });
      }
      if (ids.length > 1) {
        if (!destinationId) {
          // Fallback: update individually when unassigning multiple cars
          await Promise.all(ids.map((id) => api.cars.update(id, { location_id: '' })));
          return { affected: ids.length };
        }
        return api.cars.bulk({
          action: 'update_fields',
          car_ids: ids,
          location_id: destinationId,
        });
      }
      return null;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.cars.all });
      void qc.invalidateQueries({ queryKey: queryKeys.locations.all });
      void qc.invalidateQueries({ queryKey: queryKeys.locations.stats });
      void qc.invalidateQueries({ queryKey: ['locations', 'detail'] });
      void qc.invalidateQueries({ queryKey: ['locations', 'cars'] });
      toast.success(isMovingLocation ? 'Location moved' : 'Car(s) relocated');
      onOpenChange(false);
      onMoved?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const dialogTitle =
    title ??
    (movingLocation
      ? `Move “${movingLocation.name}”`
      : `Relocate ${(carIds ?? []).length === 1 ? 'car' : `${(carIds ?? []).length} cars`}`);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{dialogTitle}</DialogTitle>
          <DialogDescription>
            {isMovingLocation
              ? 'Choose a new parent location or leave blank to move to the top level.'
              : 'Pick a destination storage location. All collection metadata is preserved.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label>{isMovingLocation ? 'New parent location' : 'Destination location'}</Label>
          <Combobox
            value={destinationId}
            onChange={setDestinationId}
            placeholder={isMovingLocation ? 'Top level (root)' : 'Unassigned'}
            options={options}
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={moveMutation.isPending} onClick={() => moveMutation.mutate()}>
            {moveMutation.isPending ? 'Moving…' : 'Move'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
