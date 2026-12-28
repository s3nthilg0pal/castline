import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowCounterClockwise,
  ArrowsOutCardinal,
  PencilSimple,
  Tag,
  Trash,
  X,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import type { BulkCarsRequest, OwnershipStatus } from '@castline/api-client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { OWNERSHIP_STATUSES } from './car-schema';
import { useReferenceData } from './hooks/use-reference-data';
import { MoveLocationDialog } from '@/features/storage/move-location-dialog';

export interface BulkActionBarProps {
  selectedIds: Set<string>;
  totalVisible: number;
  onSelectAllVisible: () => void;
  onClear: () => void;
}

const NO_CHANGE = '__no_change__';

export function BulkActionBar({
  selectedIds,
  totalVisible,
  onSelectAllVisible,
  onClear,
}: BulkActionBarProps) {
  const qc = useQueryClient();
  const [tagsOpen, setTagsOpen] = useState(false);
  const [tagMode, setTagMode] = useState<'add_tags' | 'remove_tags'>('add_tags');
  const [chosenTagIds, setChosenTagIds] = useState<string[]>([]);

  const [editOpen, setEditOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [diecastMfrId, setDiecastMfrId] = useState(NO_CHANGE);
  const [vehicleMfrId, setVehicleMfrId] = useState(NO_CHANGE);
  const [seriesId, setSeriesId] = useState(NO_CHANGE);
  const [scaleId, setScaleId] = useState(NO_CHANGE);
  const [editionId, setEditionId] = useState(NO_CHANGE);
  const [locationId, setLocationId] = useState(NO_CHANGE);
  const [status, setStatus] = useState(NO_CHANGE);

  const ref = useReferenceData(diecastMfrId !== NO_CHANGE ? diecastMfrId : undefined);

  const bulkMutation = useMutation({
    mutationFn: (payload: BulkCarsRequest) => api.cars.bulk(payload),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: queryKeys.cars.all });
      if (res.errors && res.errors.length > 0) {
        toast.warning(
          `Updated ${res.affected} car(s) with ${res.errors.length} issue(s): ${res.errors[0]}`,
        );
      } else {
        toast.success(`Updated ${res.affected} car(s)`);
      }
      setTagsOpen(false);
      setChosenTagIds([]);
      setEditOpen(false);
      resetEditFields();
      onClear();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const resetEditFields = () => {
    setDiecastMfrId(NO_CHANGE);
    setVehicleMfrId(NO_CHANGE);
    setSeriesId(NO_CHANGE);
    setScaleId(NO_CHANGE);
    setEditionId(NO_CHANGE);
    setLocationId(NO_CHANGE);
    setStatus(NO_CHANGE);
  };

  if (selectedIds.size === 0) return null;

  const carIds = [...selectedIds];

  const handleApplyTags = () => {
    if (chosenTagIds.length === 0) {
      toast.error('Select at least one tag');
      return;
    }
    bulkMutation.mutate({
      action: tagMode,
      car_ids: carIds,
      tag_ids: chosenTagIds,
    });
  };

  const handleApplyEdit = () => {
    const payload: BulkCarsRequest = {
      action: 'update_fields',
      car_ids: carIds,
    };
    let hasChange = false;
    if (diecastMfrId !== NO_CHANGE) {
      payload.diecast_manufacturer_id = diecastMfrId;
      hasChange = true;
    }
    if (vehicleMfrId !== NO_CHANGE) {
      payload.vehicle_manufacturer_id = vehicleMfrId;
      hasChange = true;
    }
    if (seriesId !== NO_CHANGE) {
      payload.series_id = seriesId;
      hasChange = true;
    }
    if (scaleId !== NO_CHANGE) {
      payload.scale_id = scaleId;
      hasChange = true;
    }
    if (editionId !== NO_CHANGE) {
      payload.edition_id = editionId;
      hasChange = true;
    }
    if (locationId !== NO_CHANGE) {
      payload.location_id = locationId;
      hasChange = true;
    }
    if (status !== NO_CHANGE) {
      payload.ownership_status = status as OwnershipStatus;
      hasChange = true;
    }
    if (!hasChange) {
      toast.error('Choose at least one field to update');
      return;
    }
    bulkMutation.mutate(payload);
  };

  return (
    <>
      <div
        role="region"
        aria-label="Bulk actions"
        className="sticky bottom-4 z-30 mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/95 px-4 py-2.5 shadow-lg backdrop-blur-sm"
      >
        <div className="flex items-center gap-2 text-sm">
          <span className="font-semibold tabular-nums">{selectedIds.size} selected</span>
          {selectedIds.size < totalVisible && (
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={onSelectAllVisible}>
              Select all {totalVisible}
            </Button>
          )}
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={onClear}>
            <X size={13} />
            Clear
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setTagMode('add_tags');
              setTagsOpen(true);
            }}
          >
            <Tag size={14} />
            Tags
          </Button>
          <Button variant="outline" size="sm" onClick={() => setMoveOpen(true)}>
            <ArrowsOutCardinal size={14} />
            Move
          </Button>
          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
            <PencilSimple size={14} />
            Edit fields
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={bulkMutation.isPending}
            onClick={() => bulkMutation.mutate({ action: 'archive', car_ids: carIds })}
          >
            <Archive size={14} />
            Archive
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={bulkMutation.isPending}
            onClick={() => bulkMutation.mutate({ action: 'restore', car_ids: carIds })}
          >
            <ArrowCounterClockwise size={14} />
            Restore
          </Button>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
              >
                <Trash size={14} />
                Delete
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete {selectedIds.size} selected car(s)?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently deletes the selected entries and their photographs from disk.
                  This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => bulkMutation.mutate({ action: 'delete', car_ids: carIds })}
                >
                  Delete {selectedIds.size} car(s)
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* Bulk Tags Dialog */}
      <Dialog open={tagsOpen} onOpenChange={setTagsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Tags ({selectedIds.size} cars)</DialogTitle>
            <DialogDescription>
              Choose whether to add or remove the selected tags across all selected cars.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex gap-2">
              <Button
                size="sm"
                variant={tagMode === 'add_tags' ? 'default' : 'outline'}
                onClick={() => setTagMode('add_tags')}
              >
                Add tags
              </Button>
              <Button
                size="sm"
                variant={tagMode === 'remove_tags' ? 'default' : 'outline'}
                onClick={() => setTagMode('remove_tags')}
              >
                Remove tags
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ref.tags.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No tags exist yet. Create tags under Manage → Tags.
                </p>
              ) : (
                ref.tags.map((tag) => {
                  const active = chosenTagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() =>
                        setChosenTagIds((prev) =>
                          active ? prev.filter((id) => id !== tag.id) : [...prev, tag.id],
                        )
                      }
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-foreground bg-primary text-primary-foreground'
                          : 'border-border bg-background text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {tag.name}
                    </button>
                  );
                })
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTagsOpen(false)}>
              Cancel
            </Button>
            <Button disabled={bulkMutation.isPending} onClick={handleApplyTags}>
              {tagMode === 'add_tags' ? 'Add tags' : 'Remove tags'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Edit Fields Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bulk Edit ({selectedIds.size} cars)</DialogTitle>
            <DialogDescription>
              Only the fields you change will be updated on the selected cars.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">Diecast Brand</Label>
              <Select value={diecastMfrId} onValueChange={setDiecastMfrId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_CHANGE}>No change</SelectItem>
                  {ref.diecastManufacturers.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Vehicle Make</Label>
              <Select value={vehicleMfrId} onValueChange={setVehicleMfrId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_CHANGE}>No change</SelectItem>
                  {ref.vehicleManufacturers.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Series</Label>
              <Select value={seriesId} onValueChange={setSeriesId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_CHANGE}>No change</SelectItem>
                  {ref.series.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Scale</Label>
              <Select value={scaleId} onValueChange={setScaleId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_CHANGE}>No change</SelectItem>
                  {ref.scales.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Edition</Label>
              <Select value={editionId} onValueChange={setEditionId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_CHANGE}>No change</SelectItem>
                  {ref.editions.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Storage Location</Label>
              <Select value={locationId} onValueChange={setLocationId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_CHANGE}>No change</SelectItem>
                  {ref.locations.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Ownership Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_CHANGE}>No change</SelectItem>
                  {OWNERSHIP_STATUSES.map((s) => (
                    <SelectItem key={s} value={s} className="capitalize">
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button disabled={bulkMutation.isPending} onClick={handleApplyEdit}>
              Apply changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <MoveLocationDialog
        open={moveOpen}
        onOpenChange={setMoveOpen}
        locations={ref.locations}
        carIds={carIds}
        onMoved={onClear}
      />
    </>
  );
}
