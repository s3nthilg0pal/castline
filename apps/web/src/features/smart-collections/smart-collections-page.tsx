import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Heart, PencilSimple, Plus, Stack, Trash } from '@phosphor-icons/react';
import { toast } from 'sonner';
import type { SmartCollection } from '@castline/api-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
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
import { smartCollectionsQueryOptions } from '@/lib/query-options';
import { useReferenceData } from '@/features/collection/hooks/use-reference-data';
import { summariseSmartFilters } from './parse-smart-filters';

const ANY = '__any__';

export function SmartCollectionsPage() {
  const qc = useQueryClient();
  const listQuery = useQuery(smartCollectionsQueryOptions());
  const ref = useReferenceData();

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newBrand, setNewBrand] = useState(ANY);
  const [newMake, setNewMake] = useState(ANY);
  const [newScale, setNewScale] = useState(ANY);
  const [newEdition, setNewEdition] = useState(ANY);
  const [newPhotos, setNewPhotos] = useState(ANY);

  const [editing, setEditing] = useState<SmartCollection | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const items = useMemo(() => {
    const raw = listQuery.data ?? [];
    return [...raw].sort((a, b) => {
      if (a.is_favourite !== b.is_favourite) return a.is_favourite ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }, [listQuery.data]);

  const createMutation = useMutation({
    mutationFn: () => {
      const filters: Record<string, unknown> = {};
      if (newBrand !== ANY) filters.diecast_manufacturer_id = newBrand;
      if (newMake !== ANY) filters.vehicle_manufacturer_id = newMake;
      if (newScale !== ANY) filters.scale_id = newScale;
      if (newEdition !== ANY) filters.edition_id = newEdition;
      if (newPhotos === 'yes') filters.has_images = true;
      if (newPhotos === 'no') filters.has_images = false;
      return api.smartCollections.create({
        name: newName.trim(),
        description: newDesc.trim() || null,
        filters: JSON.stringify(filters),
      });
    },
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: queryKeys.smartCollections.all });
      toast.success(`Created "${created.name}"`);
      setCreateOpen(false);
      setNewName('');
      setNewDesc('');
      setNewBrand(ANY);
      setNewMake(ANY);
      setNewScale(ANY);
      setNewEdition(ANY);
      setNewPhotos(ANY);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      name,
      description,
      is_favourite,
    }: {
      id: string;
      name?: string;
      description?: string | null;
      is_favourite?: boolean;
    }) => api.smartCollections.update(id, { name, description, is_favourite }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.smartCollections.all });
      setEditing(null);
      toast.success('Smart collection updated');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.smartCollections.remove(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.smartCollections.all });
      toast.success('Smart collection deleted');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Smart Collections
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Saved dynamic filter views that stay automatically up to date as your garage grows.
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus size={15} weight="bold" />
          New collection
        </Button>
      </header>

      {listQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
          <Stack size={44} weight="duotone" className="text-muted-foreground/60" />
          <h2 className="mt-3 text-base font-semibold tracking-tight">No smart collections yet</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Create a dynamic rule here, or apply filters in My Garage and click “Save smart”.
          </p>
          <Button size="sm" className="mt-5" onClick={() => setCreateOpen(true)}>
            <Plus size={15} weight="bold" />
            Create smart collection
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((col) => {
            const badges = summariseSmartFilters(col.filters, ref);
            return (
              <Card
                key={col.id}
                className="flex flex-col transition-colors hover:border-foreground/25"
              >
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base leading-snug">
                      <Link
                        to="/smart-collections/$collectionId"
                        params={{ collectionId: col.id }}
                        className="hover:underline underline-offset-4"
                      >
                        {col.name}
                      </Link>
                    </CardTitle>
                    <button
                      type="button"
                      aria-label={
                        col.is_favourite ? 'Unfavourite collection' : 'Favourite collection'
                      }
                      aria-pressed={col.is_favourite}
                      onClick={() =>
                        updateMutation.mutate({ id: col.id, is_favourite: !col.is_favourite })
                      }
                      className="rounded p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <Heart
                        size={16}
                        weight={col.is_favourite ? 'fill' : 'regular'}
                        className={col.is_favourite ? 'text-rose-500' : undefined}
                      />
                    </button>
                  </div>
                  {col.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2">{col.description}</p>
                  )}
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {badges.length > 0 ? (
                      badges.map((b) => (
                        <Badge key={b} variant="secondary" className="text-[11px]">
                          {b}
                        </Badge>
                      ))
                    ) : (
                      <Badge variant="outline" className="text-[11px]">
                        All active cars
                      </Badge>
                    )}
                  </div>

                  <div className="mt-auto flex items-center justify-between border-t border-border/60 pt-3">
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="h-7 w-7"
                        aria-label={`Edit ${col.name}`}
                        onClick={() => {
                          setEditing(col);
                          setEditName(col.name);
                          setEditDesc(col.description ?? '');
                        }}
                      >
                        <PencilSimple size={13} />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="h-7 w-7 text-destructive hover:text-destructive"
                            aria-label={`Delete ${col.name}`}
                          >
                            <Trash size={13} />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete “{col.name}”?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This removes the saved filter view. Your cars remain untouched.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              onClick={() => deleteMutation.mutate(col.id)}
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>

                    <Button variant="ghost" size="sm" className="h-7 text-xs" asChild>
                      <Link to="/smart-collections/$collectionId" params={{ collectionId: col.id }}>
                        Open
                        <ArrowRight size={12} />
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Smart Collection Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Smart Collection</DialogTitle>
            <DialogDescription>
              Define a dynamic rule to browse matching cars without duplicating records.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="sc-name">Name</Label>
              <Input
                id="sc-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Mini GT Porsches"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sc-desc">Description (optional)</Label>
              <Textarea
                id="sc-desc"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Notes about this collection"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Brand</Label>
                <Select value={newBrand} onValueChange={setNewBrand}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ANY}>Any brand</SelectItem>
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
                <Select value={newMake} onValueChange={setNewMake}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ANY}>Any make</SelectItem>
                    {ref.vehicleManufacturers.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Scale</Label>
                <Select value={newScale} onValueChange={setNewScale}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ANY}>Any scale</SelectItem>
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
                <Select value={newEdition} onValueChange={setNewEdition}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ANY}>Any edition</SelectItem>
                    {ref.editions.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Photographs</Label>
                <Select value={newPhotos} onValueChange={setNewPhotos}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ANY}>Any</SelectItem>
                    <SelectItem value="yes">Has photographs</SelectItem>
                    <SelectItem value="no">Missing photographs</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!newName.trim() || createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? 'Creating…' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Smart Collection Dialog */}
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Smart Collection</DialogTitle>
            <DialogDescription>Rename or update the description.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-sc-name">Name</Label>
              <Input
                id="edit-sc-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-sc-desc">Description</Label>
              <Textarea
                id="edit-sc-desc"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              disabled={!editName.trim() || updateMutation.isPending || !editing}
              onClick={() =>
                editing &&
                updateMutation.mutate({
                  id: editing.id,
                  name: editName.trim(),
                  description: editDesc.trim() || null,
                })
              }
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
