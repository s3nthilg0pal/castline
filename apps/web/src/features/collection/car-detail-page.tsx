import { useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import {
  Archive,
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowRight,
  ArrowSquareOut,
  ArrowsOutCardinal,
  CarProfile,
  Copy,
  Eye,
  EyeSlash,
  Heart,
  MagnifyingGlass,
  MapPin,
  PencilSimple,
  Plus,
  QrCode,
  Star,
  Trash,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { getCarImageUrl, type WikiSearchItem } from '@castline/api-client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  carDetailQueryOptions,
  customAttributesQueryOptions,
  locationsQueryOptions,
  relatedCarsQueryOptions,
} from '@/lib/query-options';
import { normalizeImageForUpload } from '@/lib/image-normalize';
import { formatReferenceLinkLabel, getBrandWikiInfo } from '@/lib/wiki';
import { cn, formatBytes, formatMoney, getEditionBadgeClasses } from '@/lib/utils';
import { useFavouriteMutation } from './hooks/use-favourite-mutation';
import { ImageLightbox } from './image-lightbox';
import { ImageDropzone } from './image-dropzone';
import { CarCard } from './car-card';
import { formatCustomAttributeValue, parseCustomAttributes } from './custom-attributes-fields';
import { MoveLocationDialog } from '@/features/storage/move-location-dialog';
import { QrLabelDialog } from '@/features/storage/qr-label-dialog';

function MetaRow({ label, value }: { label: string; value?: string | number | null }) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/60 py-2 last:border-0 text-sm">
      <dt className="text-muted-foreground shrink-0">{label}</dt>
      <dd className="text-right font-medium text-foreground break-words">{value}</dd>
    </div>
  );
}

export function CarDetailPage({ carId }: { carId: string }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: car } = useSuspenseQuery(carDetailQueryOptions(carId));
  const customAttrsQuery = useQuery(customAttributesQueryOptions());
  const relatedQuery = useQuery(relatedCarsQueryOptions(carId));
  const locationsQuery = useQuery(locationsQueryOptions());
  const favMutation = useFavouriteMutation();

  const [moveOpen, setMoveOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  const customAttrValues = parseCustomAttributes(car.custom_attributes);
  const customAttrEntries = Object.entries(customAttrValues)
    .map(([key, val]) => {
      const formatted = formatCustomAttributeValue(val);
      if (!formatted) return null;
      const def = (customAttrsQuery.data ?? []).find((d) => d.key === key);
      return { key, label: def?.label ?? key, value: formatted };
    })
    .filter((x): x is { key: string; label: string; value: string } => x !== null);
  const relatedCars = relatedQuery.data ?? [];

  const [activeIdx, setActiveIdx] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [uploading, setUploading] = useState(false);
  const [wikiResults, setWikiResults] = useState<WikiSearchItem[] | null>(null);
  const [wikiSearching, setWikiSearching] = useState(false);

  const safeIdx = activeIdx < car.images.length ? activeIdx : 0;
  const activeImage = car.images[safeIdx];

  const title = car.vehicle_manufacturer_name
    ? `${car.vehicle_manufacturer_name} ${car.vehicle_model}`
    : car.vehicle_model;

  const links: string[] = (() => {
    try {
      const parsed = JSON.parse(car.reference_links) as unknown;
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  })();

  const brandWiki = getBrandWikiInfo(car.diecast_manufacturer_name);
  const hasBrandWikiLink = brandWiki ? links.some((u) => u.includes(brandWiki.host)) : false;

  const linkWikiMutation = useMutation({
    mutationFn: (wikiUrl: string) =>
      api.cars.update(car.id, {
        reference_links: JSON.stringify(links.includes(wikiUrl) ? links : [...links, wikiUrl]),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.cars.detail(car.id) });
      setWikiResults(null);
      toast.success(`${brandWiki?.label ?? 'Wiki'} link saved`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleFindWiki = async () => {
    if (!brandWiki) return;
    setWikiSearching(true);
    try {
      const res =
        brandWiki.kind === 'matchbox'
          ? await api.wiki.searchMatchbox(title)
          : await api.wiki.searchHotWheels(title);
      setWikiResults(res.results);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setWikiSearching(false);
    }
  };

  const duplicateMutation = useMutation({
    mutationFn: () => api.cars.duplicate(car.id),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: queryKeys.cars.all });
      toast.success('Duplicated entry');
      void navigate({ to: '/cars/$carId', params: { carId: created.id } });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const publicMutation = useMutation({
    mutationFn: (next: boolean) => api.cars.update(car.id, { is_public: next }),
    onSuccess: (updated) => {
      qc.setQueryData(queryKeys.cars.detail(car.id), updated);
      void qc.invalidateQueries({ queryKey: ['cars', 'infinite'] });
      toast.success(updated.is_public ? 'Shown in Guest Portal' : 'Hidden from Guest Portal');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const archiveMutation = useMutation({
    mutationFn: () => (car.archived_at ? api.cars.restore(car.id) : api.cars.archive(car.id)),
    onSuccess: (updated) => {
      qc.setQueryData(queryKeys.cars.detail(car.id), updated);
      void qc.invalidateQueries({ queryKey: ['cars', 'infinite'] });
      toast.success(updated.archived_at ? 'Car archived' : 'Car restored to garage');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.cars.remove(car.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.cars.all });
      toast.success('Car permanently deleted');
      void navigate({ to: '/' });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const setPrimaryMutation = useMutation({
    mutationFn: (imageId: string) => api.carImages.update(car.id, imageId, { is_primary: true }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.cars.detail(car.id) });
      void qc.invalidateQueries({ queryKey: ['cars', 'infinite'] });
      toast.success('Primary photo updated');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteImageMutation = useMutation({
    mutationFn: (imageId: string) => api.carImages.remove(car.id, imageId),
    onSuccess: () => {
      setActiveIdx(0);
      void qc.invalidateQueries({ queryKey: queryKeys.cars.detail(car.id) });
      void qc.invalidateQueries({ queryKey: ['cars', 'infinite'] });
      toast.success('Photo removed');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const reorderMutation = useMutation({
    mutationFn: (ids: string[]) => api.carImages.reorder(car.id, ids),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.cars.detail(car.id) });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleMoveImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= car.images.length) return;
    const ids = car.images.map((i) => i.id);
    const tmp = ids[idx]!;
    ids[idx] = ids[target]!;
    ids[target] = tmp;
    setActiveIdx(target);
    reorderMutation.mutate(ids);
  };

  const handleUpload = async () => {
    if (uploadFiles.length === 0) return;
    setUploading(true);
    try {
      for (let i = 0; i < uploadFiles.length; i++) {
        const raw = uploadFiles[i];
        if (!raw) continue;
        const key = `${raw.name}-${i}`;
        const normalized = await normalizeImageForUpload(raw);
        await api.carImages.upload(car.id, normalized, {
          filename: raw.name,
          onProgress: (pct) => setUploadProgress((prev) => ({ ...prev, [key]: pct })),
        });
      }
      setUploadFiles([]);
      setUploadProgress({});
      await qc.invalidateQueries({ queryKey: queryKeys.cars.detail(car.id) });
      await qc.invalidateQueries({ queryKey: ['cars', 'infinite'] });
      toast.success('Photos uploaded');
    } catch (err) {
      toast.error(`Upload failed: ${(err as Error).message}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Top navigation & actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/">
              <ArrowLeft size={14} />
              Back to garage
            </Link>
          </Button>
          {(car.prev_id || car.next_id) && (
            <div className="flex items-center gap-1 border-l border-border pl-2">
              <Button
                variant="outline"
                size="icon-sm"
                disabled={!car.prev_id}
                aria-label="Previous car"
                asChild={Boolean(car.prev_id)}
              >
                {car.prev_id ? (
                  <Link to="/cars/$carId" params={{ carId: car.prev_id }}>
                    <ArrowLeft size={14} />
                  </Link>
                ) : (
                  <ArrowLeft size={14} />
                )}
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={!car.next_id}
                aria-label="Next car"
                asChild={Boolean(car.next_id)}
              >
                {car.next_id ? (
                  <Link to="/cars/$carId" params={{ carId: car.next_id }}>
                    <ArrowRight size={14} />
                  </Link>
                ) : (
                  <ArrowRight size={14} />
                )}
              </Button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            aria-pressed={car.is_favourite}
            onClick={() => favMutation.mutate({ id: car.id, isFavourite: !car.is_favourite })}
          >
            <Heart
              size={14}
              weight={car.is_favourite ? 'fill' : 'regular'}
              className={car.is_favourite ? 'text-rose-500' : undefined}
            />
            {car.is_favourite ? 'Favourited' : 'Favourite'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-pressed={car.is_public}
            disabled={publicMutation.isPending}
            title={car.is_public ? 'Shown in Guest Portal' : 'Hidden from Guest Portal'}
            onClick={() => publicMutation.mutate(!car.is_public)}
          >
            {car.is_public ? (
              <Eye size={14} className="text-primary" />
            ) : (
              <EyeSlash size={14} className="text-muted-foreground" />
            )}
            {car.is_public ? 'Guest Portal' : 'Hidden'}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setQrOpen(true)}>
            <QrCode size={14} />
            QR label
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to="/cars/$carId/edit" params={{ carId: car.id }}>
              <PencilSimple size={14} />
              Edit
            </Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={duplicateMutation.isPending}
            onClick={() => duplicateMutation.mutate()}
          >
            <Copy size={14} />
            Duplicate
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={archiveMutation.isPending}
            onClick={() => archiveMutation.mutate()}
          >
            {car.archived_at ? (
              <>
                <ArrowCounterClockwise size={14} />
                Restore
              </>
            ) : (
              <>
                <Archive size={14} />
                Archive
              </>
            )}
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
                <AlertDialogTitle>Permanently delete this car?</AlertDialogTitle>
                <AlertDialogDescription>
                  This removes <strong>{title}</strong> and all of its stored photographs
                  permanently. Consider archiving instead if you want to keep its record.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => deleteMutation.mutate()}
                >
                  Delete permanently
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Photography Showcase & Manager */}
        <div className="space-y-4 lg:col-span-7">
          <div className="relative overflow-hidden rounded-xl border border-border bg-muted aspect-[4/3]">
            {activeImage ? (
              <button
                type="button"
                onClick={() => setLightboxIdx(safeIdx)}
                className="block h-full w-full cursor-zoom-in"
                aria-label="Open full-screen photo"
              >
                <img
                  src={getCarImageUrl(activeImage.id, 'original')}
                  alt={title}
                  className="h-full w-full object-cover"
                />
              </button>
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground/60">
                <CarProfile size={64} weight="duotone" />
                <p className="text-sm font-medium">No photographs yet</p>
              </div>
            )}
          </div>

          {car.images.length > 0 && (
            <div className="space-y-2">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {car.images.map((img, i) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveIdx(i)}
                    className={cn(
                      'relative h-20 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-colors cursor-pointer',
                      i === safeIdx
                        ? 'border-foreground'
                        : 'border-transparent opacity-75 hover:opacity-100',
                    )}
                  >
                    <img
                      src={getCarImageUrl(img.id, 'thumb')}
                      alt={`${title} photo ${i + 1}`}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    {img.is_primary && (
                      <span
                        className="absolute left-1 top-1 rounded bg-black/75 p-0.5 text-amber-300"
                        title="Primary photo"
                      >
                        <Star size={11} weight="fill" />
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {activeImage && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs">
                  <span className="text-muted-foreground tabular-nums">
                    {activeImage.width && activeImage.height
                      ? `${activeImage.width}×${activeImage.height} · `
                      : ''}
                    {formatBytes(activeImage.byte_size)}
                  </span>
                  <div className="flex items-center gap-1">
                    {!activeImage.is_primary && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => setPrimaryMutation.mutate(activeImage.id)}
                      >
                        <Star size={13} />
                        Set primary
                      </Button>
                    )}
                    {car.images.length > 1 && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="h-7 w-7"
                          disabled={safeIdx === 0}
                          aria-label="Move photo left"
                          onClick={() => handleMoveImage(safeIdx, -1)}
                        >
                          <ArrowLeft size={13} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="h-7 w-7"
                          disabled={safeIdx === car.images.length - 1}
                          aria-label="Move photo right"
                          onClick={() => handleMoveImage(safeIdx, 1)}
                        >
                          <ArrowRight size={13} />
                        </Button>
                      </>
                    )}
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs text-destructive hover:text-destructive"
                        >
                          <Trash size={13} />
                          Remove
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete this photo?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This permanently removes the original photograph and its thumbnail.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            onClick={() => deleteImageMutation.mutate(activeImage.id)}
                          >
                            Delete photo
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              )}
            </div>
          )}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Add Photographs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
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
        </div>

        {/* Right: Editorial Metadata */}
        <div className="space-y-4 lg:col-span-5">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              {car.scale_label && (
                <Badge variant="outline" className="tabular-nums">
                  {car.scale_label}
                </Badge>
              )}
              {car.edition_name && (
                <Badge className={getEditionBadgeClasses(car.edition_color)}>
                  {car.edition_name}
                </Badge>
              )}
              {!car.is_public && (
                <Badge variant="outline" className="gap-1 text-muted-foreground">
                  <EyeSlash size={12} />
                  Private
                </Badge>
              )}
              {car.archived_at && <Badge variant="destructive">Archived</Badge>}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
          </div>

          {car.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {car.tags.map((tag) => (
                <Badge key={tag.id} variant="secondary">
                  {tag.name}
                </Badge>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm">
            <div className="flex min-w-0 items-center gap-2">
              <MapPin size={16} weight="duotone" className="text-muted-foreground shrink-0" />
              {car.location_id && car.location_name ? (
                <>
                  <span className="text-muted-foreground">Stored in</span>
                  <Link
                    to="/storage/$locationId"
                    params={{ locationId: car.location_id }}
                    className="truncate font-medium text-foreground underline underline-offset-4 hover:text-muted-foreground"
                  >
                    {car.location_name}
                  </Link>
                </>
              ) : (
                <span className="text-muted-foreground">Storage unassigned</span>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              onClick={() => setMoveOpen(true)}
            >
              <ArrowsOutCardinal size={13} />
              Move
            </Button>
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Vehicle</CardTitle>
            </CardHeader>
            <CardContent>
              <dl>
                <MetaRow label="Make" value={car.vehicle_manufacturer_name} />
                <MetaRow label="Model" value={car.vehicle_model} />
                <MetaRow label="Generation" value={car.vehicle_generation} />
                <MetaRow label="Year" value={car.vehicle_year} />
                <MetaRow label="Category" value={car.category_name} />
                <MetaRow label="Colour" value={car.colour} />
                <MetaRow label="Livery" value={car.livery} />
                <MetaRow label="Origin" value={car.country_of_origin} />
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Diecast Release</CardTitle>
            </CardHeader>
            <CardContent>
              <dl>
                <MetaRow label="Brand" value={car.diecast_manufacturer_name} />
                <MetaRow label="Scale" value={car.scale_label} />
                <MetaRow label="Series" value={car.series_name} />
                <MetaRow label="Edition" value={car.edition_name} />
                <MetaRow label="Variant" value={car.variant} />
                <MetaRow label="Casting #" value={car.casting_number} />
                <MetaRow label="Product #" value={car.product_number} />
                <MetaRow label="Release Year" value={car.release_year} />
                <MetaRow label="Material" value={car.material} />
                <MetaRow label="Packaging" value={car.packaging_type} />
                <MetaRow
                  label="Production"
                  value={
                    car.production_quantity
                      ? car.production_number
                        ? `${car.production_number} / ${car.production_quantity}`
                        : `${car.production_quantity} pcs`
                      : null
                  }
                />
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Ownership</CardTitle>
            </CardHeader>
            <CardContent>
              <dl>
                <MetaRow label="Quantity" value={car.quantity} />
                <MetaRow label="Status" value={car.ownership_status} />
                <MetaRow label="Car Condition" value={car.vehicle_condition} />
                <MetaRow label="Pack Condition" value={car.packaging_condition} />
                <MetaRow label="Purchase Date" value={car.purchase_date} />
                <MetaRow
                  label="Purchase Price"
                  value={formatMoney(car.purchase_price, car.purchase_currency)}
                />
                <MetaRow label="Purchased From" value={car.purchased_from} />
              </dl>
            </CardContent>
          </Card>

          {customAttrEntries.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Custom Attributes</CardTitle>
              </CardHeader>
              <CardContent>
                <dl>
                  {customAttrEntries.map((entry) => (
                    <MetaRow key={entry.key} label={entry.label} value={entry.value} />
                  ))}
                </dl>
              </CardContent>
            </Card>
          )}

          {car.notes && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                  {car.notes}
                </p>
              </CardContent>
            </Card>
          )}

          {(links.length > 0 || Boolean(brandWiki)) && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>References</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {links.length > 0 && (
                  <ul className="space-y-1.5">
                    {links.map((url) => (
                      <li key={url}>
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm text-foreground underline underline-offset-4 hover:text-muted-foreground break-all"
                        >
                          <ArrowSquareOut size={14} className="shrink-0" />
                          {formatReferenceLinkLabel(url)}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}

                {brandWiki && !hasBrandWikiLink && (
                  <div className="space-y-2 border-t border-border/60 pt-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={wikiSearching}
                        onClick={() => void handleFindWiki()}
                      >
                        <MagnifyingGlass size={14} />
                        {wikiSearching ? 'Searching Wiki…' : `Find on ${brandWiki.label}`}
                      </Button>
                      <a
                        href={brandWiki.searchUrl(title)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                      >
                        <ArrowSquareOut size={12} />
                        Search Wiki
                      </a>
                    </div>

                    {wikiResults && wikiResults.length === 0 && (
                      <p className="text-xs text-muted-foreground">
                        No exact match found — try &ldquo;Search Wiki&rdquo; above.
                      </p>
                    )}

                    {wikiResults && wikiResults.length > 0 && (
                      <ul className="space-y-1.5">
                        {wikiResults.map((item) => (
                          <li
                            key={item.url}
                            className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-2.5 py-1.5 text-xs"
                          >
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-w-0 items-center gap-1 truncate font-medium text-foreground hover:underline"
                            >
                              <ArrowSquareOut size={12} className="shrink-0" />
                              <span className="truncate">{item.title}</span>
                            </a>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-6 shrink-0 px-2 text-[11px]"
                              disabled={linkWikiMutation.isPending}
                              onClick={() => linkWikiMutation.mutate(item.url)}
                            >
                              <Plus size={11} weight="bold" />
                              Link
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {relatedCars.length > 0 && (
        <section className="space-y-3 border-t border-border pt-6">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Related Variants
            </h2>
            <p className="text-xs text-muted-foreground">
              Other releases sharing the same vehicle, casting number, or series.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {relatedCars.map((rel) => (
              <CarCard
                key={rel.id}
                car={rel}
                density="compact"
                onToggleFavourite={(id, next) => favMutation.mutate({ id, isFavourite: next })}
              />
            ))}
          </div>
        </section>
      )}

      <ImageLightbox
        images={car.images}
        index={lightboxIdx}
        onIndexChange={setLightboxIdx}
        title={title}
      />

      <MoveLocationDialog
        open={moveOpen}
        onOpenChange={setMoveOpen}
        locations={locationsQuery.data ?? []}
        carIds={[car.id]}
        currentLocationId={car.location_id}
      />

      <QrLabelDialog
        open={qrOpen}
        onOpenChange={setQrOpen}
        title={title}
        subtitle={`${car.diecast_manufacturer_name}${car.scale_label ? ` · ${car.scale_label}` : ''}`}
        shortCode={car.short_code}
        urlPath={`/cars/${car.id}`}
      />
    </div>
  );
}
