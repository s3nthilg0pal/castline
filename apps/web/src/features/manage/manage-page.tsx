import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GitMerge, PencilSimple, Plus, Trash } from '@phosphor-icons/react';
import { toast } from 'sonner';
import type {
  CustomAttributeDefinition,
  CustomAttributeType,
  DiecastManufacturer,
  Series,
  VehicleManufacturer,
} from '@castline/api-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { customAttributesQueryOptions } from '@/lib/query-options';
import { useReferenceData } from '@/features/collection/hooks/use-reference-data';

const ATTR_TYPES: Array<{ value: CustomAttributeType; label: string }> = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'boolean', label: 'Boolean (Yes/No)' },
  { value: 'date', label: 'Date' },
  { value: 'single_select', label: 'Single selection' },
  { value: 'multi_select', label: 'Multiple selection' },
];

type MergeKind = 'diecast' | 'vehicle' | 'series';

interface MergeDialogState {
  kind: MergeKind;
  sourceId: string;
  sourceLabel: string;
}

export function ManagePage() {
  const qc = useQueryClient();
  const ref = useReferenceData();
  const customAttrsQuery = useQuery(customAttributesQueryOptions());
  const customAttrs = customAttrsQuery.data ?? [];

  // Inline create state
  const [newDiecastName, setNewDiecastName] = useState('');
  const [newVehicleName, setNewVehicleName] = useState('');
  const [newSeriesName, setNewSeriesName] = useState('');
  const [newSeriesBrandId, setNewSeriesBrandId] = useState('');
  const [newScaleLabel, setNewScaleLabel] = useState('');
  const [newEditionName, setNewEditionName] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newTagName, setNewTagName] = useState('');

  // Rename dialog
  const [renameState, setRenameState] = useState<{
    kind: 'diecast' | 'vehicle' | 'series' | 'scale' | 'edition' | 'category' | 'tag';
    id: string;
    value: string;
  } | null>(null);

  // Merge dialog
  const [mergeState, setMergeState] = useState<MergeDialogState | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState('');

  // Custom attribute dialog
  const [attrOpen, setAttrOpen] = useState(false);
  const [editingAttr, setEditingAttr] = useState<CustomAttributeDefinition | null>(null);
  const [attrKey, setAttrKey] = useState('');
  const [attrLabel, setAttrLabel] = useState('');
  const [attrType, setAttrType] = useState<CustomAttributeType>('text');
  const [attrOptionsText, setAttrOptionsText] = useState('');
  const [attrRequired, setAttrRequired] = useState(false);

  const invalidateAll = (key: readonly unknown[]) => {
    void qc.invalidateQueries({ queryKey: key });
    void qc.invalidateQueries({ queryKey: queryKeys.cars.all });
  };

  const renameMutation = useMutation({
    mutationFn: async (s: NonNullable<typeof renameState>) => {
      const val = s.value.trim();
      switch (s.kind) {
        case 'diecast':
          return api.reference.updateDiecastManufacturer(s.id, { name: val });
        case 'vehicle':
          return api.reference.updateVehicleManufacturer(s.id, { name: val });
        case 'series':
          return api.reference.updateSeries(s.id, { name: val });
        case 'scale':
          return api.reference.updateScale(s.id, { label: val });
        case 'edition':
          return api.reference.updateEdition(s.id, { name: val });
        case 'category':
          return api.reference.updateCategory(s.id, { name: val });
        case 'tag':
          return api.reference.updateTag(s.id, { name: val });
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.reference.all });
      void qc.invalidateQueries({ queryKey: queryKeys.cars.all });
      setRenameState(null);
      toast.success('Updated');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteRefMutation = useMutation({
    mutationFn: async ({
      kind,
      id,
    }: {
      kind: 'diecast' | 'vehicle' | 'series' | 'scale' | 'edition' | 'category' | 'tag';
      id: string;
    }) => {
      switch (kind) {
        case 'diecast':
          return api.reference.deleteDiecastManufacturer(id);
        case 'vehicle':
          return api.reference.deleteVehicleManufacturer(id);
        case 'series':
          return api.reference.deleteSeries(id);
        case 'scale':
          return api.reference.deleteScale(id);
        case 'edition':
          return api.reference.deleteEdition(id);
        case 'category':
          return api.reference.deleteCategory(id);
        case 'tag':
          return api.reference.deleteTag(id);
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.reference.all });
      void qc.invalidateQueries({ queryKey: queryKeys.cars.all });
      toast.success('Deleted');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const mergeMutation = useMutation({
    mutationFn: async ({
      kind,
      source_id,
      target_id,
    }: {
      kind: MergeKind;
      source_id: string;
      target_id: string;
    }) => {
      if (kind === 'diecast')
        return api.reference.mergeDiecastManufacturers({ source_id, target_id });
      if (kind === 'vehicle')
        return api.reference.mergeVehicleManufacturers({ source_id, target_id });
      return api.reference.mergeSeries({ source_id, target_id });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.reference.all });
      void qc.invalidateQueries({ queryKey: queryKeys.cars.all });
      setMergeState(null);
      setMergeTargetId('');
      toast.success('Merged records successfully');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const saveAttrMutation = useMutation({
    mutationFn: () => {
      const options = attrOptionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      if (editingAttr) {
        return api.customAttributes.update(editingAttr.id, {
          label: attrLabel.trim(),
          options,
          is_required: attrRequired,
        });
      }
      return api.customAttributes.create({
        key: attrKey.trim(),
        label: attrLabel.trim(),
        value_type: attrType,
        options,
        is_required: attrRequired,
      });
    },
    onSuccess: () => {
      invalidateAll(queryKeys.customAttributes.all);
      setAttrOpen(false);
      setEditingAttr(null);
      toast.success(editingAttr ? 'Attribute updated' : 'Attribute created');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteAttrMutation = useMutation({
    mutationFn: (id: string) => api.customAttributes.remove(id),
    onSuccess: () => {
      invalidateAll(queryKeys.customAttributes.all);
      toast.success('Custom attribute deleted');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const openNewAttr = () => {
    setEditingAttr(null);
    setAttrKey('');
    setAttrLabel('');
    setAttrType('text');
    setAttrOptionsText('');
    setAttrRequired(false);
    setAttrOpen(true);
  };

  const openEditAttr = (def: CustomAttributeDefinition) => {
    setEditingAttr(def);
    setAttrKey(def.key);
    setAttrLabel(def.label);
    setAttrType(def.value_type);
    setAttrOptionsText(def.options.join('\n'));
    setAttrRequired(def.is_required);
    setAttrOpen(true);
  };

  const mergeCandidates: Array<{ id: string; label: string }> = mergeState
    ? mergeState.kind === 'diecast'
      ? (ref.diecastManufacturers as DiecastManufacturer[])
          .filter((x) => x.id !== mergeState.sourceId)
          .map((x) => ({ id: x.id, label: x.name }))
      : mergeState.kind === 'vehicle'
        ? (ref.vehicleManufacturers as VehicleManufacturer[])
            .filter((x) => x.id !== mergeState.sourceId)
            .map((x) => ({ id: x.id, label: x.name }))
        : (ref.series as Series[])
            .filter((x) => x.id !== mergeState.sourceId)
            .map((x) => ({ id: x.id, label: x.name }))
    : [];

  function renderSimpleRow(
    kind: 'diecast' | 'vehicle' | 'series' | 'scale' | 'edition' | 'category' | 'tag',
    id: string,
    label: string,
    carCount?: number | null,
    sublabel?: string,
    allowMerge?: boolean,
  ) {
    return (
      <div
        key={id}
        className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-2.5 last:border-0"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">{label}</p>
          {sublabel && <p className="truncate text-xs text-muted-foreground">{sublabel}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {typeof carCount === 'number' && (
            <Badge variant="secondary" className="tabular-nums text-[11px]">
              {carCount} {carCount === 1 ? 'car' : 'cars'}
            </Badge>
          )}
          {allowMerge && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="h-7 w-7"
              title="Merge duplicate"
              aria-label={`Merge ${label}`}
              onClick={() => {
                setMergeState({ kind: kind as MergeKind, sourceId: id, sourceLabel: label });
                setMergeTargetId('');
              }}
            >
              <GitMerge size={14} />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            className="h-7 w-7"
            title="Rename"
            aria-label={`Rename ${label}`}
            onClick={() => setRenameState({ kind, id, value: label })}
          >
            <PencilSimple size={14} />
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="h-7 w-7 text-destructive hover:text-destructive"
                title="Delete"
                aria-label={`Delete ${label}`}
              >
                <Trash size={14} />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete “{label}”?</AlertDialogTitle>
                <AlertDialogDescription>
                  Items still referenced by cars cannot be deleted and will return an in-use error.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => deleteRefMutation.mutate({ kind, id })}
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1100px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Manage Reference</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Organise manufacturers, series, scales, editions, tags, and custom attributes.
        </p>
      </div>

      <Tabs defaultValue="diecast">
        <TabsList>
          <TabsTrigger value="diecast">Diecast Brands</TabsTrigger>
          <TabsTrigger value="vehicle">Vehicle Makes</TabsTrigger>
          <TabsTrigger value="series">Series</TabsTrigger>
          <TabsTrigger value="scales">Scales</TabsTrigger>
          <TabsTrigger value="editions">Editions</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="tags">Tags</TabsTrigger>
          <TabsTrigger value="attributes">Custom Attributes</TabsTrigger>
        </TabsList>

        <TabsContent value="diecast" className="space-y-4">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newDiecastName.trim()) return;
              void ref.createDiecastManufacturer.mutateAsync(newDiecastName.trim()).then(() => {
                setNewDiecastName('');
              });
            }}
          >
            <Input
              value={newDiecastName}
              onChange={(e) => setNewDiecastName(e.target.value)}
              placeholder="New diecast brand (e.g. Pop Race)"
              className="max-w-xs"
            />
            <Button type="submit" size="sm" disabled={!newDiecastName.trim()}>
              <Plus size={14} weight="bold" />
              Add brand
            </Button>
          </form>
          <Card>
            <CardContent className="p-0">
              {ref.diecastManufacturers.map((m) =>
                renderSimpleRow('diecast', m.id, m.name, m.car_count, m.country ?? undefined, true),
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="vehicle" className="space-y-4">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newVehicleName.trim()) return;
              void ref.createVehicleManufacturer.mutateAsync(newVehicleName.trim()).then(() => {
                setNewVehicleName('');
              });
            }}
          >
            <Input
              value={newVehicleName}
              onChange={(e) => setNewVehicleName(e.target.value)}
              placeholder="New vehicle make (e.g. Mazda)"
              className="max-w-xs"
            />
            <Button type="submit" size="sm" disabled={!newVehicleName.trim()}>
              <Plus size={14} weight="bold" />
              Add make
            </Button>
          </form>
          <Card>
            <CardContent className="p-0">
              {ref.vehicleManufacturers.map((m) =>
                renderSimpleRow('vehicle', m.id, m.name, m.car_count, m.country ?? undefined, true),
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="series" className="space-y-4">
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newSeriesName.trim() || !newSeriesBrandId) return;
              void ref.createSeries
                .mutateAsync({
                  diecast_manufacturer_id: newSeriesBrandId,
                  name: newSeriesName.trim(),
                })
                .then(() => {
                  setNewSeriesName('');
                });
            }}
          >
            <Select value={newSeriesBrandId} onValueChange={setNewSeriesBrandId}>
              <SelectTrigger className="h-9 w-48 text-xs">
                <SelectValue placeholder="Select brand…" />
              </SelectTrigger>
              <SelectContent>
                {ref.diecastManufacturers.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              value={newSeriesName}
              onChange={(e) => setNewSeriesName(e.target.value)}
              placeholder="New series name"
              className="max-w-xs"
            />
            <Button type="submit" size="sm" disabled={!newSeriesName.trim() || !newSeriesBrandId}>
              <Plus size={14} weight="bold" />
              Add series
            </Button>
          </form>
          <Card>
            <CardContent className="p-0">
              {ref.series.map((s) => {
                const brand = ref.diecastManufacturers.find(
                  (m) => m.id === s.diecast_manufacturer_id,
                );
                return renderSimpleRow('series', s.id, s.name, s.car_count, brand?.name, true);
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="scales" className="space-y-4">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newScaleLabel.trim()) return;
              void ref.createScale
                .mutateAsync(newScaleLabel.trim())
                .then(() => setNewScaleLabel(''));
            }}
          >
            <Input
              value={newScaleLabel}
              onChange={(e) => setNewScaleLabel(e.target.value)}
              placeholder="New scale (e.g. 1:87)"
              className="max-w-xs"
            />
            <Button type="submit" size="sm" disabled={!newScaleLabel.trim()}>
              <Plus size={14} weight="bold" />
              Add scale
            </Button>
          </form>
          <Card>
            <CardContent className="p-0">
              {ref.scales.map((s) => renderSimpleRow('scale', s.id, s.label))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="editions" className="space-y-4">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newEditionName.trim()) return;
              void ref.createEdition
                .mutateAsync(newEditionName.trim())
                .then(() => setNewEditionName(''));
            }}
          >
            <Input
              value={newEditionName}
              onChange={(e) => setNewEditionName(e.target.value)}
              placeholder="New edition (e.g. RLC Exclusive)"
              className="max-w-xs"
            />
            <Button type="submit" size="sm" disabled={!newEditionName.trim()}>
              <Plus size={14} weight="bold" />
              Add edition
            </Button>
          </form>
          <Card>
            <CardContent className="p-0">
              {ref.editions.map((e) => renderSimpleRow('edition', e.id, e.name))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories" className="space-y-4">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newCategoryName.trim()) return;
              void ref.createCategory
                .mutateAsync(newCategoryName.trim())
                .then(() => setNewCategoryName(''));
            }}
          >
            <Input
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="New category (e.g. Rally)"
              className="max-w-xs"
            />
            <Button type="submit" size="sm" disabled={!newCategoryName.trim()}>
              <Plus size={14} weight="bold" />
              Add category
            </Button>
          </form>
          <Card>
            <CardContent className="p-0">
              {ref.categories.map((c) => renderSimpleRow('category', c.id, c.name))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tags" className="space-y-4">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newTagName.trim()) return;
              void ref.createTag.mutateAsync(newTagName.trim()).then(() => setNewTagName(''));
            }}
          >
            <Input
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder="New tag (e.g. Grail)"
              className="max-w-xs"
            />
            <Button type="submit" size="sm" disabled={!newTagName.trim()}>
              <Plus size={14} weight="bold" />
              Add tag
            </Button>
          </form>
          <Card>
            <CardContent className="p-0">
              {ref.tags.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">
                  No tags created yet.
                </p>
              ) : (
                ref.tags.map((t) => renderSimpleRow('tag', t.id, t.name, t.car_count))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attributes" className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={openNewAttr}>
              <Plus size={14} weight="bold" />
              New attribute
            </Button>
          </div>
          <Card>
            <CardContent className="p-0">
              {customAttrs.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">
                  No custom attribute definitions yet.
                </p>
              ) : (
                customAttrs.map((def) => (
                  <div
                    key={def.id}
                    className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3 last:border-0"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium">{def.label}</p>
                        <Badge variant="outline" className="text-[10px]">
                          {def.value_type}
                        </Badge>
                        {def.is_required && (
                          <Badge variant="secondary" className="text-[10px]">
                            required
                          </Badge>
                        )}
                      </div>
                      <p className="font-mono text-xs text-muted-foreground">{def.key}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="h-7 w-7"
                        aria-label={`Edit ${def.label}`}
                        onClick={() => openEditAttr(def)}
                      >
                        <PencilSimple size={14} />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="h-7 w-7 text-destructive hover:text-destructive"
                            aria-label={`Delete ${def.label}`}
                          >
                            <Trash size={14} />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete “{def.label}”?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Existing values saved on cars remain in JSONB until edited.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              onClick={() => deleteAttrMutation.mutate(def.id)}
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Rename Dialog */}
      <Dialog open={Boolean(renameState)} onOpenChange={(o) => !o && setRenameState(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename</DialogTitle>
            <DialogDescription>Update the display name across your collection.</DialogDescription>
          </DialogHeader>
          <Input
            value={renameState?.value ?? ''}
            onChange={(e) =>
              setRenameState((prev) => (prev ? { ...prev, value: e.target.value } : null))
            }
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameState(null)}>
              Cancel
            </Button>
            <Button
              disabled={!renameState?.value.trim() || renameMutation.isPending}
              onClick={() => renameState && renameMutation.mutate(renameState)}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Merge Duplicate Dialog */}
      <Dialog open={Boolean(mergeState)} onOpenChange={(o) => !o && setMergeState(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Merge “{mergeState?.sourceLabel}”</DialogTitle>
            <DialogDescription>
              All cars referencing <strong>{mergeState?.sourceLabel}</strong> will be moved into the
              selected target record, and the duplicate will be removed.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label>Target record to keep</Label>
            <Select value={mergeTargetId} onValueChange={setMergeTargetId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose target…" />
              </SelectTrigger>
              <SelectContent>
                {mergeCandidates.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMergeState(null)}>
              Cancel
            </Button>
            <Button
              disabled={!mergeTargetId || mergeMutation.isPending || !mergeState}
              onClick={() =>
                mergeState &&
                mergeMutation.mutate({
                  kind: mergeState.kind,
                  source_id: mergeState.sourceId,
                  target_id: mergeTargetId,
                })
              }
            >
              {mergeMutation.isPending ? 'Merging…' : 'Merge duplicate'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Custom Attribute Dialog */}
      <Dialog open={attrOpen} onOpenChange={setAttrOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingAttr ? `Edit “${editingAttr.label}”` : 'New Custom Attribute'}
            </DialogTitle>
            <DialogDescription>
              Extend car metadata without modifying the database schema.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {!editingAttr && (
              <div className="space-y-1.5">
                <Label htmlFor="ca-key">Key (snake_case)</Label>
                <Input
                  id="ca-key"
                  value={attrKey}
                  onChange={(e) => setAttrKey(e.target.value)}
                  placeholder="wheel_type"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="ca-label">Label</Label>
              <Input
                id="ca-label"
                value={attrLabel}
                onChange={(e) => setAttrLabel(e.target.value)}
                placeholder="Wheel Type"
              />
            </div>
            {!editingAttr && (
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select
                  value={attrType}
                  onValueChange={(v) => setAttrType(v as CustomAttributeType)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ATTR_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {(attrType === 'single_select' || attrType === 'multi_select') && (
              <div className="space-y-1.5">
                <Label htmlFor="ca-opts">Options (one per line)</Label>
                <textarea
                  id="ca-opts"
                  value={attrOptionsText}
                  onChange={(e) => setAttrOptionsText(e.target.value)}
                  placeholder={'Real Riders\nPlastic\nRubber'}
                  className="flex min-h-[88px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            )}
            <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
              <Label htmlFor="ca-req" className="text-sm cursor-pointer">
                Required field
              </Label>
              <Switch id="ca-req" checked={attrRequired} onCheckedChange={setAttrRequired} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAttrOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={
                !attrLabel.trim() || (!editingAttr && !attrKey.trim()) || saveAttrMutation.isPending
              }
              onClick={() => saveAttrMutation.mutate()}
            >
              {editingAttr ? 'Save' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
