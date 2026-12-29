import { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeSlash, Heart, WarningCircle } from '@phosphor-icons/react';
import { toast } from 'sonner';
import type { CarIdentifyResponse } from '@castline/api-client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Combobox } from '@/components/shared/combobox';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { duplicateCarsQueryOptions } from '@/lib/query-options';
import { normalizeImageForUpload } from '@/lib/image-normalize';
import { loadRecentQuickAdd, saveRecentQuickAdd } from '@/lib/recent-values';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useReferenceData } from './hooks/use-reference-data';
import { ImageDropzone } from './image-dropzone';
import { AiIdentifyBar, type UnmatchedAiItem } from './ai-identify-bar';

export interface QuickAddDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultLocationId?: string;
}

export function QuickAddDialog({ open, onOpenChange, defaultLocationId }: QuickAddDialogProps) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [vehicleModel, setVehicleModel] = useState('');
  const [diecastMfrId, setDiecastMfrId] = useState('');
  const [vehicleMfrId, setVehicleMfrId] = useState('');
  const [scaleId, setScaleId] = useState('');
  const [seriesId, setSeriesId] = useState('');
  const [editionId, setEditionId] = useState('');
  const [colour, setColour] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [isFavourite, setIsFavourite] = useState(false);
  const [isPublic, setIsPublic] = useState(true);
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [referenceLinks, setReferenceLinks] = useState<string[]>([]);
  const [aiResult, setAiResult] = useState<CarIdentifyResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ref = useReferenceData(diecastMfrId || undefined);

  useEffect(() => {
    if (open) {
      const recent = loadRecentQuickAdd();
      setDiecastMfrId((prev) => prev || recent.diecast_manufacturer_id || '');
      setScaleId((prev) => prev || recent.scale_id || '');
      setError(null);
    }
  }, [open]);

  const debouncedModel = useDebouncedValue(vehicleModel.trim(), 300);
  const dupQuery = useQuery(
    duplicateCarsQueryOptions(
      { vehicle_model: debouncedModel, diecast_manufacturer_id: diecastMfrId },
      open && Boolean(debouncedModel) && Boolean(diecastMfrId),
    ),
  );

  const resetForm = (keepDefaults: boolean) => {
    setVehicleModel('');
    setVehicleMfrId('');
    setSeriesId('');
    setEditionId('');
    setColour('');
    setQuantity('1');
    setIsFavourite(false);
    setIsPublic(true);
    setFiles([]);
    setProgress({});
    setReferenceLinks([]);
    setAiResult(null);
    setError(null);
    if (!keepDefaults) {
      setDiecastMfrId('');
      setScaleId('');
    }
  };

  const handleSave = async (addAnother: boolean) => {
    const model = vehicleModel.trim();
    if (!model) {
      setError('Vehicle model is required.');
      return;
    }
    if (!diecastMfrId) {
      setError('Diecast manufacturer is required.');
      return;
    }

    const qtyNum = Number(quantity || '1');
    if (!Number.isInteger(qtyNum) || qtyNum < 0) {
      setError('Quantity must be 0 or greater.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await api.cars.create({
        vehicle_model: model,
        diecast_manufacturer_id: diecastMfrId,
        vehicle_manufacturer_id: vehicleMfrId || null,
        scale_id: scaleId || null,
        series_id: seriesId || null,
        edition_id: editionId || null,
        location_id: defaultLocationId || null,
        colour: colour.trim() || null,
        quantity: qtyNum,
        is_favourite: isFavourite,
        is_public: isPublic,
        reference_links: referenceLinks.length > 0 ? JSON.stringify(referenceLinks) : undefined,
      });

      saveRecentQuickAdd({
        diecast_manufacturer_id: diecastMfrId,
        scale_id: scaleId || undefined,
      });

      for (let i = 0; i < files.length; i++) {
        const raw = files[i];
        if (!raw) continue;
        const key = `${raw.name}-${i}`;
        try {
          const normalized = await normalizeImageForUpload(raw);
          await api.carImages.upload(created.id, normalized, {
            isPrimary: i === 0,
            filename: raw.name,
            onProgress: (pct) => setProgress((prev) => ({ ...prev, [key]: pct })),
          });
        } catch (uploadErr) {
          toast.error(`Car saved, but photo "${raw.name}" failed: ${(uploadErr as Error).message}`);
        }
      }

      await qc.invalidateQueries({ queryKey: queryKeys.cars.all });
      await qc.invalidateQueries({ queryKey: queryKeys.locations.all });
      await qc.invalidateQueries({ queryKey: queryKeys.locations.stats });
      if (defaultLocationId) {
        await qc.invalidateQueries({ queryKey: ['locations', 'detail', defaultLocationId] });
        await qc.invalidateQueries({ queryKey: ['locations', 'cars', defaultLocationId] });
      }
      toast.success(`Added ${created.vehicle_model}`);

      if (addAnother) {
        resetForm(true);
      } else {
        resetForm(false);
        onOpenChange(false);
        void navigate({ to: '/cars/$carId', params: { carId: created.id } });
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const applyAiResult = (result: CarIdentifyResponse) => {
    setAiResult(result);
    if (result.vehicle_model) setVehicleModel(result.vehicle_model);
    if (result.matched_diecast_manufacturer_id) {
      setDiecastMfrId(result.matched_diecast_manufacturer_id);
    }
    if (result.matched_vehicle_manufacturer_id) {
      setVehicleMfrId(result.matched_vehicle_manufacturer_id);
    }
    if (result.matched_scale_id) setScaleId(result.matched_scale_id);
    if (result.matched_series_id) setSeriesId(result.matched_series_id);
    if (result.matched_edition_id) setEditionId(result.matched_edition_id);
    if (result.colour) setColour(result.colour);
    if (result.wiki_url) {
      const wikiUrl = result.wiki_url;
      setReferenceLinks((prev) => (prev.includes(wikiUrl) ? prev : [...prev, wikiUrl]));
    }
  };

  const unmatchedAiItems: UnmatchedAiItem[] = [];
  if (aiResult) {
    if (aiResult.diecast_manufacturer && !diecastMfrId) {
      const name = aiResult.diecast_manufacturer;
      unmatchedAiItems.push({
        key: 'brand',
        kind: 'brand',
        label: name,
        onCreate: async () => {
          const created = await ref.createDiecastManufacturer.mutateAsync(name);
          setDiecastMfrId(created.id);
        },
      });
    }
    if (aiResult.vehicle_manufacturer && !vehicleMfrId) {
      const name = aiResult.vehicle_manufacturer;
      unmatchedAiItems.push({
        key: 'make',
        kind: 'make',
        label: name,
        onCreate: async () => {
          const created = await ref.createVehicleManufacturer.mutateAsync(name);
          setVehicleMfrId(created.id);
        },
      });
    }
    if (aiResult.scale && !scaleId) {
      const label = aiResult.scale;
      unmatchedAiItems.push({
        key: 'scale',
        kind: 'scale',
        label,
        onCreate: async () => {
          const created = await ref.createScale.mutateAsync(label);
          setScaleId(created.id);
        },
      });
    }
    if (aiResult.edition && !editionId) {
      const name = aiResult.edition;
      unmatchedAiItems.push({
        key: 'edition',
        kind: 'edition',
        label: name,
        onCreate: async () => {
          const created = await ref.createEdition.mutateAsync(name);
          setEditionId(created.id);
        },
      });
    }
    if (aiResult.series && !seriesId && diecastMfrId) {
      const name = aiResult.series;
      const dmId = diecastMfrId;
      unmatchedAiItems.push({
        key: 'series',
        kind: 'series',
        label: name,
        onCreate: async () => {
          const created = await ref.createSeries.mutateAsync({
            diecast_manufacturer_id: dmId,
            name,
          });
          setSeriesId(created.id);
        },
      });
    }
  }

  const duplicates = dupQuery.data ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Quick Add Car</DialogTitle>
          <DialogDescription>
            Only vehicle model and brand are required. Drop photos first if you prefer.
          </DialogDescription>
        </DialogHeader>

        <form
          className="min-w-0 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave(false);
          }}
        >
          <ImageDropzone
            files={files}
            onChange={setFiles}
            disabled={submitting}
            progress={progress}
            compact
          />

          <AiIdentifyBar
            files={files}
            disabled={submitting}
            defaultLocationId={defaultLocationId}
            isPublic={isPublic}
            onQueued={() => {
              resetForm(false);
              onOpenChange(false);
            }}
            onApply={applyAiResult}
            lastResult={aiResult}
            unmatchedItems={unmatchedAiItems}
            onDismissResult={() => setAiResult(null)}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&>*]:min-w-0">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="qa-model">
                Vehicle Model <span className="text-destructive">*</span>
              </Label>
              <Input
                id="qa-model"
                placeholder="e.g. 911 GT3 RS, Skyline GT-R"
                value={vehicleModel}
                onChange={(e) => setVehicleModel(e.target.value)}
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qa-brand">
                Brand (Diecast Make) <span className="text-destructive">*</span>
              </Label>
              <Combobox
                id="qa-brand"
                value={diecastMfrId}
                onChange={(v) => {
                  setDiecastMfrId(v);
                  setSeriesId('');
                }}
                placeholder="Select brand…"
                allowClear={false}
                options={ref.diecastManufacturers.map((m) => ({ value: m.id, label: m.name }))}
                onCreate={async (name) => {
                  const created = await ref.createDiecastManufacturer.mutateAsync(name);
                  setDiecastMfrId(created.id);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qa-make">Vehicle Make</Label>
              <Combobox
                id="qa-make"
                value={vehicleMfrId}
                onChange={setVehicleMfrId}
                placeholder="Porsche, Nissan…"
                options={ref.vehicleManufacturers.map((m) => ({ value: m.id, label: m.name }))}
                onCreate={async (name) => {
                  const created = await ref.createVehicleManufacturer.mutateAsync(name);
                  setVehicleMfrId(created.id);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qa-scale">Scale</Label>
              <Combobox
                id="qa-scale"
                value={scaleId}
                onChange={setScaleId}
                placeholder="1:64"
                options={ref.scales.map((s) => ({ value: s.id, label: s.label }))}
                onCreate={async (label) => {
                  const created = await ref.createScale.mutateAsync(label);
                  setScaleId(created.id);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qa-series">Series</Label>
              <Combobox
                id="qa-series"
                value={seriesId}
                onChange={setSeriesId}
                placeholder="Car Culture, Mainline…"
                options={ref.series.map((s) => ({ value: s.id, label: s.name }))}
                onCreate={
                  diecastMfrId
                    ? async (name) => {
                        const created = await ref.createSeries.mutateAsync({
                          diecast_manufacturer_id: diecastMfrId,
                          name,
                        });
                        setSeriesId(created.id);
                      }
                    : undefined
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qa-colour">Colour</Label>
              <Input
                id="qa-colour"
                placeholder="Guards Red"
                value={colour}
                onChange={(e) => setColour(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qa-edition">Edition</Label>
              <Combobox
                id="qa-edition"
                value={editionId}
                onChange={setEditionId}
                placeholder="Regular, Premium…"
                options={ref.editions.map((ed) => ({ value: ed.id, label: ed.name }))}
                onCreate={async (name) => {
                  const created = await ref.createEdition.mutateAsync(name);
                  setEditionId(created.id);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qa-qty">Quantity</Label>
              <Input
                id="qa-qty"
                type="number"
                min={0}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="tabular-nums"
              />
            </div>

            <div className="flex flex-wrap items-end gap-2 pb-1">
              <button
                type="button"
                aria-pressed={isFavourite}
                onClick={() => setIsFavourite((prev) => !prev)}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 text-sm font-medium transition-colors hover:bg-accent cursor-pointer"
              >
                <Heart
                  size={16}
                  weight={isFavourite ? 'fill' : 'regular'}
                  className={isFavourite ? 'text-rose-500' : 'text-muted-foreground'}
                />
                {isFavourite ? 'Favourited' : 'Favourite'}
              </button>
              <button
                type="button"
                aria-pressed={isPublic}
                onClick={() => setIsPublic((prev) => !prev)}
                title={isPublic ? 'Shown in Guest Portal' : 'Hidden from Guest Portal'}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 text-sm font-medium transition-colors hover:bg-accent cursor-pointer"
              >
                {isPublic ? (
                  <Eye size={16} className="text-primary" />
                ) : (
                  <EyeSlash size={16} className="text-muted-foreground" />
                )}
                {isPublic ? 'Guest Portal' : 'Private'}
              </button>
            </div>
          </div>

          {duplicates.length > 0 && (
            <div
              role="alert"
              className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200"
            >
              <div className="flex items-center gap-1.5 font-semibold">
                <WarningCircle size={15} weight="fill" />
                Possible duplicate found ({duplicates.length})
              </div>
              <ul className="mt-1.5 space-y-1">
                {duplicates.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">
                      {d.vehicle_manufacturer_name ? `${d.vehicle_manufacturer_name} ` : ''}
                      {d.vehicle_model} · {d.diecast_manufacturer_name}
                      {d.colour ? ` (${d.colour})` : ''}
                    </span>
                    <Link
                      to="/cars/$carId"
                      params={{ carId: d.id }}
                      onClick={() => onOpenChange(false)}
                      className="shrink-0 underline underline-offset-2 font-medium"
                    >
                      View
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {error && (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <DialogFooter className="items-center justify-between sm:justify-between gap-2 pt-2">
            <Link
              to="/cars/new"
              onClick={() => onOpenChange(false)}
              className="text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Open full form
            </Link>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => void handleSave(true)}
              >
                Save & add another
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save car'}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
