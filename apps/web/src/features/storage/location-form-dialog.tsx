import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { LocationDetail, LocationSummary } from '@castline/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
import { Combobox } from '@/components/shared/combobox';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { getValidParentOptions, LOCATION_TYPES, type LocationType } from './storage-utils';

export interface LocationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locations: LocationSummary[];
  existing?: LocationDetail | LocationSummary | null;
  defaultParentId?: string | null;
  onSaved?: (saved: LocationDetail) => void;
}

export function LocationFormDialog({
  open,
  onOpenChange,
  locations,
  existing,
  defaultParentId,
  onSaved,
}: LocationFormDialogProps) {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const [locationType, setLocationType] = useState<LocationType>('custom');
  const [capacity, setCapacity] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (existing) {
      setName(existing.name);
      setParentId(existing.parent_id ?? '');
      setLocationType((existing.location_type as LocationType) || 'custom');
      setCapacity(
        existing.capacity !== null && existing.capacity !== undefined
          ? String(existing.capacity)
          : '',
      );
      setDescription(existing.description ?? '');
      setNotes(existing.notes ?? '');
      setShortCode(existing.short_code ?? '');
    } else {
      setName('');
      setParentId(defaultParentId ?? '');
      setLocationType('shelf');
      setCapacity('');
      setDescription('');
      setNotes('');
      setShortCode('');
    }
  }, [open, existing, defaultParentId]);

  const parentOptions = getValidParentOptions(locations, existing?.id).map((l) => ({
    value: l.id,
    label: l.name,
    sublabel: l.location_type,
  }));

  const saveMutation = useMutation({
    mutationFn: async () => {
      const capTrim = capacity.trim();
      const capNum = capTrim ? Number(capTrim) : undefined;
      if (capTrim && (Number.isNaN(capNum) || !Number.isInteger(capNum) || (capNum ?? 0) < 0)) {
        throw new Error('Capacity must be a non-negative whole number.');
      }
      if (existing) {
        return api.locations.update(existing.id, {
          name: name.trim(),
          parent_id: parentId,
          location_type: locationType,
          description: description.trim(),
          capacity: capNum ?? null,
          clear_capacity: !capTrim,
          notes: notes.trim(),
          short_code: shortCode.trim() || null,
        });
      }
      return api.locations.create({
        name: name.trim(),
        parent_id: parentId || null,
        location_type: locationType,
        description: description.trim() || null,
        capacity: capNum ?? null,
        notes: notes.trim() || null,
        short_code: shortCode.trim() || null,
      });
    },
    onSuccess: (saved) => {
      void qc.invalidateQueries({ queryKey: queryKeys.locations.all });
      void qc.invalidateQueries({ queryKey: queryKeys.locations.stats });
      void qc.invalidateQueries({ queryKey: ['locations', 'detail'] });
      toast.success(existing ? 'Location updated' : `Created "${saved.name}"`);
      onOpenChange(false);
      onSaved?.(saved);
    },
    onError: (err: Error) => {
      setError(err.message);
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{existing ? 'Edit Location' : 'New Storage Location'}</DialogTitle>
          <DialogDescription>
            Organise rooms, cabinets, shelves, drawers, boxes, or display cases hierarchically.
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) {
              setError('Location name is required.');
              return;
            }
            setError(null);
            saveMutation.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="loc-name">
              Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="loc-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Display Cabinet 1, Shelf 2"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select
                value={locationType}
                onValueChange={(v) => setLocationType(v as LocationType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LOCATION_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="loc-capacity">Capacity (optional)</Label>
              <Input
                id="loc-capacity"
                type="number"
                min={0}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                placeholder="e.g. 24"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Parent Location</Label>
            <Combobox
              value={parentId}
              onChange={setParentId}
              placeholder="Top level (no parent)"
              options={parentOptions}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="loc-desc">Description</Label>
            <Input
              id="loc-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Glass IKEA cabinet in study"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="loc-code">Short Code (optional)</Label>
              <Input
                id="loc-code"
                value={shortCode}
                onChange={(e) => setShortCode(e.target.value)}
                placeholder="Auto-generated if empty"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="loc-notes">Notes</Label>
            <Textarea
              id="loc-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Lighting notes, riser layout, etc."
            />
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving…' : existing ? 'Save changes' : 'Create location'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
