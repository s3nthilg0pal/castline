import { useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import {
  Archive,
  ArrowLeft,
  ArrowsOutCardinal,
  CheckSquare,
  Folder,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  QrCode,
  Star,
  Trash,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { getLocationImageUrl } from '@castline/api-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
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
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import {
  locationCarsQueryOptions,
  locationDetailQueryOptions,
  locationsQueryOptions,
} from '@/lib/query-options';
import { normalizeImageForUpload } from '@/lib/image-normalize';
import { cn } from '@/lib/utils';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { CarCard } from '@/features/collection/car-card';
import { ImageDropzone } from '@/features/collection/image-dropzone';
import { QuickAddDialog } from '@/features/collection/quick-add-dialog';
import { useFavouriteMutation } from '@/features/collection/hooks/use-favourite-mutation';
import { LocationFormDialog } from './location-form-dialog';
import { MoveLocationDialog } from './move-location-dialog';
import { QrLabelDialog } from './qr-label-dialog';
import { formatLocationType } from './storage-utils';

export function LocationDetailPage({ locationId }: { locationId: string }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: location } = useSuspenseQuery(locationDetailQueryOptions(locationId));
  const allLocationsQuery = useQuery(locationsQueryOptions());
  const allLocations = allLocationsQuery.data ?? [];
  const favMutation = useFavouriteMutation();

  const [includeDescendants, setIncludeDescendants] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const debouncedQ = useDebouncedValue(searchInput.trim(), 250);

  const carsQuery = useQuery(
    locationCarsQueryOptions(locationId, {
      include_descendants: includeDescendants,
      q: debouncedQ || undefined,
      limit: 60,
      sort: 'created_desc',
    }),
  );
  const cars = carsQuery.data?.items ?? [];

  const [editOpen, setEditOpen] = useState(false);
  const [addChildOpen, setAddChildOpen] = useState(false);
  const [addCarOpen, setAddCarOpen] = useState(false);
  const [moveSelfOpen, setMoveSelfOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  const [selectMode, setSelectMode] = useState(false);
  const [selectedCarIds, setSelectedCarIds] = useState<Set<string>>(() => new Set());
  const [relocateCarsOpen, setRelocateCarsOpen] = useState(false);

  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [uploading, setUploading] = useState(false);

  const deleteMutation = useMutation({
    mutationFn: () =>
      api.locations.remove(location.id, {
        unassignCars: location.car_count > 0,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.locations.all });
      void qc.invalidateQueries({ queryKey: queryKeys.locations.stats });
      void qc.invalidateQueries({ queryKey: queryKeys.cars.all });
      toast.success(`Deleted "${location.name}"`);
      void navigate({ to: '/storage' });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const setPrimaryImgMutation = useMutation({
    mutationFn: (imageId: string) =>
      api.locations.updateImage(location.id, imageId, { is_primary: true }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.locations.detail(location.id) });
      void qc.invalidateQueries({ queryKey: queryKeys.locations.all });
      toast.success('Primary photo updated');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteImgMutation = useMutation({
    mutationFn: (imageId: string) => api.locations.removeImage(location.id, imageId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.locations.detail(location.id) });
      void qc.invalidateQueries({ queryKey: queryKeys.locations.all });
      toast.success('Photo removed');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleUpload = async () => {
    if (uploadFiles.length === 0) return;
    setUploading(true);
    try {
      for (let i = 0; i < uploadFiles.length; i++) {
        const raw = uploadFiles[i];
        if (!raw) continue;
        const key = `${raw.name}-${i}`;
        const normalized = await normalizeImageForUpload(raw);
        await api.locations.uploadImage(location.id, normalized, {
          filename: raw.name,
          onProgress: (pct) => setUploadProgress((prev) => ({ ...prev, [key]: pct })),
        });
      }
      setUploadFiles([]);
      setUploadProgress({});
      await qc.invalidateQueries({ queryKey: queryKeys.locations.detail(location.id) });
      await qc.invalidateQueries({ queryKey: queryKeys.locations.all });
      toast.success('Location photos uploaded');
    } catch (err) {
      toast.error(`Upload failed: ${(err as Error).message}`);
    } finally {
      setUploading(false);
    }
  };

  const toggleSelectCar = (id: string) => {
    setSelectedCarIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const capacityPct =
    location.capacity && location.capacity > 0
      ? Math.min(100, Math.round((location.car_count / location.capacity) * 100))
      : null;

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Breadcrumbs */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
      >
        <Link to="/storage" className="inline-flex items-center gap-1 hover:text-foreground">
          <ArrowLeft size={12} />
          Storage
        </Link>
        {location.ancestors.map((anc) => (
          <span key={anc.id} className="inline-flex items-center gap-1.5">
            <span>/</span>
            <Link
              to="/storage/$locationId"
              params={{ locationId: anc.id }}
              className="hover:text-foreground"
            >
              {anc.name}
            </Link>
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span>/</span>
          <span className="font-medium text-foreground">{location.name}</span>
        </span>
      </nav>

      {/* Header */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="capitalize">
              {formatLocationType(location.location_type)}
            </Badge>
            {location.short_code && (
              <Badge variant="secondary" className="font-mono text-[11px]">
                {location.short_code}
              </Badge>
            )}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{location.name}</h1>
          {location.description && (
            <p className="text-sm text-muted-foreground">{location.description}</p>
          )}
          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-muted-foreground tabular-nums">
            <span>
              <strong className="text-foreground">{location.car_count}</strong> direct
            </span>
            <span>
              <strong className="text-foreground">{location.total_car_count}</strong> incl.
              sub-locations
            </span>
            {location.capacity !== null && location.capacity !== undefined && (
              <span className="inline-flex items-center gap-2">
                <span className="inline-block h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                  <span
                    className={cn(
                      'block h-full rounded-full',
                      (capacityPct ?? 0) >= 100 ? 'bg-amber-500' : 'bg-foreground/75',
                    )}
                    style={{ width: `${capacityPct ?? 0}%` }}
                  />
                </span>
                <span>
                  {location.car_count} / {location.capacity} capacity
                  {location.capacity > location.car_count
                    ? ` (${location.capacity - location.car_count} free)`
                    : ''}
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => setAddCarOpen(true)}>
            <Plus size={14} weight="bold" />
            Add car here
          </Button>
          <Button variant="outline" size="sm" onClick={() => setQrOpen(true)}>
            <QrCode size={14} />
            QR label
          </Button>
          <Button variant="outline" size="sm" onClick={() => setMoveSelfOpen(true)}>
            <ArrowsOutCardinal size={14} />
            Move
          </Button>
          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
            <PencilSimple size={14} />
            Edit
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
                <AlertDialogTitle>Delete “{location.name}”?</AlertDialogTitle>
                <AlertDialogDescription>
                  {location.children.length > 0
                    ? 'This location still contains sub-locations. Move or delete them first.'
                    : location.car_count > 0
                      ? `This location holds ${location.car_count} car(s). Deleting it will unassign those cars (none of your cars will be deleted).`
                      : 'This removes the location and any attached photographs.'}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  disabled={location.children.length > 0}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => deleteMutation.mutate()}
                >
                  {location.car_count > 0 ? 'Unassign cars & delete' : 'Delete'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </header>

      {/* Notes */}
      {location.notes && (
        <div className="rounded-lg border border-border bg-card px-4 py-3 text-sm text-foreground/90 whitespace-pre-wrap">
          {location.notes}
        </div>
      )}

      {/* Child Locations */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-tight text-foreground">
            Sub-locations ({location.children.length})
          </h2>
          <Button variant="outline" size="sm" onClick={() => setAddChildOpen(true)}>
            <Plus size={13} weight="bold" />
            Add sub-location
          </Button>
        </div>

        {location.children.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {location.children.map((ch) => (
              <Link
                key={ch.id}
                to="/storage/$locationId"
                params={{ locationId: ch.id }}
                className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 transition-colors hover:border-foreground/25"
              >
                <Folder size={20} weight="duotone" className="shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{ch.name}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {formatLocationType(ch.location_type)} · {ch.total_car_count} car(s)
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Location Photos */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Location Photographs</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {location.images.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {location.images.map((img) => (
                <div
                  key={img.id}
                  className="group relative overflow-hidden rounded-lg border border-border bg-muted aspect-[4/3]"
                >
                  <img
                    src={getLocationImageUrl(img.id, 'thumb')}
                    alt={location.name}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  {img.is_primary && (
                    <span className="absolute left-1.5 top-1.5 rounded bg-black/75 p-1 text-amber-300">
                      <Star size={11} weight="fill" />
                    </span>
                  )}
                  <div className="absolute bottom-1.5 right-1.5 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    {!img.is_primary && (
                      <Button
                        size="icon-sm"
                        variant="secondary"
                        className="h-7 w-7"
                        aria-label="Set as primary photo"
                        onClick={() => setPrimaryImgMutation.mutate(img.id)}
                      >
                        <Star size={12} />
                      </Button>
                    )}
                    <Button
                      size="icon-sm"
                      variant="secondary"
                      className="h-7 w-7 text-destructive"
                      aria-label="Delete location photo"
                      onClick={() => deleteImgMutation.mutate(img.id)}
                    >
                      <Trash size={12} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <ImageDropzone
            files={uploadFiles}
            onChange={setUploadFiles}
            disabled={uploading}
            progress={uploadProgress}
            compact
          />
          {uploadFiles.length > 0 && (
            <div className="flex justify-end">
              <Button size="sm" disabled={uploading} onClick={() => void handleUpload()}>
                {uploading ? 'Uploading…' : `Upload ${uploadFiles.length} photo(s)`}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Inventory */}
      <section className="space-y-4 border-t border-border pt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight">
              Inventory ({carsQuery.data?.total ?? 0})
            </h2>
            <div className="flex items-center gap-2">
              <Switch
                id="inc-desc"
                checked={includeDescendants}
                onCheckedChange={setIncludeDescendants}
              />
              <Label htmlFor="inc-desc" className="text-xs font-normal cursor-pointer">
                Include sub-locations
              </Label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <MagnifyingGlass
                size={14}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Filter cars…"
                className="h-8 w-44 pl-8 text-xs"
              />
            </div>

            {cars.length > 0 && (
              <Button
                variant={selectMode || selectedCarIds.size > 0 ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => {
                  if (selectMode || selectedCarIds.size > 0) {
                    setSelectMode(false);
                    setSelectedCarIds(new Set());
                  } else {
                    setSelectMode(true);
                  }
                }}
              >
                <CheckSquare size={14} />
                Select
              </Button>
            )}

            {selectedCarIds.size > 0 && (
              <Button size="sm" onClick={() => setRelocateCarsOpen(true)}>
                <ArrowsOutCardinal size={14} />
                Move {selectedCarIds.size}
              </Button>
            )}
          </div>
        </div>

        {cars.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 py-12 text-center">
            <Archive size={36} weight="duotone" className="text-muted-foreground/60" />
            <p className="mt-2 text-sm text-muted-foreground">
              {includeDescendants
                ? 'No cars stored in this location or its sub-locations yet.'
                : 'No cars stored directly in this location.'}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => setAddCarOpen(true)}
            >
              <Plus size={14} />
              Add car here
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {cars.map((car) => (
              <CarCard
                key={car.id}
                car={car}
                density="comfortable"
                selectable={selectMode || selectedCarIds.size > 0}
                selected={selectedCarIds.has(car.id)}
                onToggleSelect={toggleSelectCar}
                onToggleFavourite={(id, next) => favMutation.mutate({ id, isFavourite: next })}
              />
            ))}
          </div>
        )}
      </section>

      <LocationFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        locations={allLocations}
        existing={location}
      />

      <LocationFormDialog
        open={addChildOpen}
        onOpenChange={setAddChildOpen}
        locations={allLocations}
        defaultParentId={location.id}
      />

      <QuickAddDialog
        open={addCarOpen}
        onOpenChange={setAddCarOpen}
        defaultLocationId={location.id}
      />

      <MoveLocationDialog
        open={moveSelfOpen}
        onOpenChange={setMoveSelfOpen}
        locations={allLocations}
        movingLocation={{
          id: location.id,
          parent_id: location.parent_id,
          name: location.name,
          location_type: location.location_type,
          description: location.description,
          capacity: location.capacity,
          notes: location.notes,
          short_code: location.short_code,
          car_count: location.car_count,
          total_car_count: location.total_car_count,
          primary_image_id: location.images[0]?.id ?? null,
          image_count: location.images.length,
        }}
      />

      <MoveLocationDialog
        open={relocateCarsOpen}
        onOpenChange={setRelocateCarsOpen}
        locations={allLocations}
        carIds={[...selectedCarIds]}
        currentLocationId={location.id}
        onMoved={() => {
          setSelectedCarIds(new Set());
          setSelectMode(false);
        }}
      />

      <QrLabelDialog
        open={qrOpen}
        onOpenChange={setQrOpen}
        title={location.name}
        subtitle={formatLocationType(location.location_type)}
        shortCode={location.short_code}
        urlPath={`/storage/${location.id}`}
      />
    </div>
  );
}
