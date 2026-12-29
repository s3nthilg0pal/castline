import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useForm } from '@tanstack/react-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowSquareOut,
  MagnifyingGlass,
  Plus,
  Sparkle,
  WarningCircle,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import {
  getAiQueueJobImageUrl,
  getAiQueueMediaUrl,
  type CarDetail,
  type CarIdentifyResponse,
  type WikiSearchItem,
} from '@castline/api-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import {
  aiQueueJobQueryOptions,
  customAttributesQueryOptions,
  duplicateCarsQueryOptions,
  settingsQueryOptions,
} from '@/lib/query-options';
import { normalizeImageForUpload } from '@/lib/image-normalize';
import { getBrandWikiInfo } from '@/lib/wiki';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import {
  carFormSchema,
  carFormToCreatePayload,
  carFormToUpdatePayload,
  emptyCarFormValues,
  OWNERSHIP_STATUSES,
  type CarFormValues,
} from './car-schema';
import { useReferenceData } from './hooks/use-reference-data';
import { ImageDropzone } from './image-dropzone';
import { CustomAttributesFields, parseCustomAttributes } from './custom-attributes-fields';
import { AiIdentifyBar, type UnmatchedAiItem } from './ai-identify-bar';

function detailToFormValues(car: CarDetail): CarFormValues {
  let links = '';
  try {
    const parsed = JSON.parse(car.reference_links) as unknown;
    if (Array.isArray(parsed)) {
      links = parsed.filter((x): x is string => typeof x === 'string').join('\n');
    }
  } catch {
    links = '';
  }

  return {
    vehicle_model: car.vehicle_model,
    diecast_manufacturer_id: car.diecast_manufacturer_id,
    vehicle_manufacturer_id: car.vehicle_manufacturer_id ?? '',
    vehicle_generation: car.vehicle_generation ?? '',
    vehicle_year: car.vehicle_year ? String(car.vehicle_year) : '',
    category_id: car.category_id ?? '',
    colour: car.colour ?? '',
    livery: car.livery ?? '',
    country_of_origin: car.country_of_origin ?? '',
    scale_id: car.scale_id ?? '',
    series_id: car.series_id ?? '',
    casting_number: car.casting_number ?? '',
    product_number: car.product_number ?? '',
    release_year: car.release_year ? String(car.release_year) : '',
    edition_id: car.edition_id ?? '',
    variant: car.variant ?? '',
    material: car.material ?? '',
    production_quantity: car.production_quantity ? String(car.production_quantity) : '',
    production_number: car.production_number ? String(car.production_number) : '',
    packaging_type: car.packaging_type ?? '',
    quantity: String(car.quantity),
    purchase_date: car.purchase_date ?? '',
    purchase_price: car.purchase_price ?? '',
    purchase_currency: car.purchase_currency,
    purchased_from: car.purchased_from ?? '',
    vehicle_condition: car.vehicle_condition ?? '',
    packaging_condition: car.packaging_condition ?? '',
    ownership_status: car.ownership_status,
    location_id: car.location_id ?? '',
    notes: car.notes ?? '',
    reference_links_text: links,
    is_favourite: car.is_favourite,
    is_public: car.is_public,
    tag_ids: car.tags.map((t) => t.id),
    custom_attributes: parseCustomAttributes(car.custom_attributes),
  };
}

export function CarFormPage({
  existing,
  queueJobId,
}: {
  existing?: CarDetail;
  queueJobId?: string;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const settings = useQuery(settingsQueryOptions());
  const customAttrsQuery = useQuery(customAttributesQueryOptions());
  const queueJobQuery = useQuery(aiQueueJobQueryOptions(queueJobId ?? ''));
  const queueJob = queueJobId ? queueJobQuery.data : undefined;
  const appliedQueueJobRef = useRef<string | null>(null);
  const customAttrDefs = customAttrsQuery.data ?? [];
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [aiResult, setAiResult] = useState<CarIdentifyResponse | null>(null);
  const [wikiResults, setWikiResults] = useState<WikiSearchItem[]>([]);
  const [wikiSearching, setWikiSearching] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saveAnother, setSaveAnother] = useState(false);

  const form = useForm({
    defaultValues: existing
      ? detailToFormValues(existing)
      : emptyCarFormValues({ purchase_currency: settings.data?.defaultCurrency ?? 'NZD' }),
    validators: {
      onSubmit: ({ value }) => {
        const parsed = carFormSchema.safeParse(value);
        if (parsed.success) return undefined;
        return parsed.error.issues.map((i) => i.message).join('. ');
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null);
      try {
        const saved = existing
          ? await api.cars.update(existing.id, carFormToUpdatePayload(value))
          : queueJobId
            ? await api.aiQueue.approve(queueJobId, carFormToCreatePayload(value))
            : await api.cars.create(carFormToCreatePayload(value));

        for (let i = 0; i < files.length; i++) {
          const raw = files[i];
          if (!raw) continue;
          const key = `${raw.name}-${i}`;
          try {
            const normalized = await normalizeImageForUpload(raw);
            await api.carImages.upload(saved.id, normalized, {
              isPrimary: !existing && !queueJobId && i === 0,
              filename: raw.name,
              onProgress: (pct) => setProgress((prev) => ({ ...prev, [key]: pct })),
            });
          } catch (uploadErr) {
            toast.error(`Photo "${raw.name}" failed: ${(uploadErr as Error).message}`);
          }
        }

        await qc.invalidateQueries({ queryKey: queryKeys.cars.all });
        if (queueJobId) {
          await qc.invalidateQueries({ queryKey: queryKeys.aiQueue.all });
          await qc.invalidateQueries({ queryKey: queryKeys.locations.all });
        }
        toast.success(existing ? 'Changes saved' : `Added ${saved.vehicle_model}`);

        if (!existing && saveAnother) {
          form.reset(
            emptyCarFormValues({
              diecast_manufacturer_id: value.diecast_manufacturer_id,
              scale_id: value.scale_id,
              purchase_currency: value.purchase_currency,
            }),
          );
          setFiles([]);
          setProgress({});
          setSaveAnother(false);
        } else {
          void navigate({ to: '/cars/$carId', params: { carId: saved.id } });
        }
      } catch (err) {
        setServerError((err as Error).message);
      }
    },
  });

  // Unsaved changes browser warning
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (form.state.isDirty && !form.state.isSubmitting) {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [form.state.isDirty, form.state.isSubmitting]);

  const ref = useReferenceData(form.state.values.diecast_manufacturer_id || undefined);
  const debouncedModel = useDebouncedValue(form.state.values.vehicle_model.trim(), 300);
  const dupQuery = useQuery(
    duplicateCarsQueryOptions(
      {
        vehicle_model: debouncedModel,
        diecast_manufacturer_id: form.state.values.diecast_manufacturer_id,
        casting_number: form.state.values.casting_number || undefined,
        exclude_id: existing?.id,
      },
      Boolean(debouncedModel) && Boolean(form.state.values.diecast_manufacturer_id),
    ),
  );
  const duplicates = dupQuery.data ?? [];

  const applyAiResult = (result: CarIdentifyResponse) => {
    setAiResult(result);
    if (result.vehicle_model) form.setFieldValue('vehicle_model', result.vehicle_model);
    if (result.matched_vehicle_manufacturer_id) {
      form.setFieldValue('vehicle_manufacturer_id', result.matched_vehicle_manufacturer_id);
    }
    if (result.vehicle_generation) {
      form.setFieldValue('vehicle_generation', result.vehicle_generation);
    }
    if (result.vehicle_year) form.setFieldValue('vehicle_year', String(result.vehicle_year));
    if (result.matched_category_id) {
      form.setFieldValue('category_id', result.matched_category_id);
    }
    if (result.colour) form.setFieldValue('colour', result.colour);
    if (result.livery) form.setFieldValue('livery', result.livery);
    if (result.country_of_origin) {
      form.setFieldValue('country_of_origin', result.country_of_origin);
    }
    if (result.matched_diecast_manufacturer_id) {
      form.setFieldValue('diecast_manufacturer_id', result.matched_diecast_manufacturer_id);
    }
    if (result.matched_scale_id) form.setFieldValue('scale_id', result.matched_scale_id);
    if (result.matched_series_id) form.setFieldValue('series_id', result.matched_series_id);
    if (result.casting_number) form.setFieldValue('casting_number', result.casting_number);
    if (result.product_number) form.setFieldValue('product_number', result.product_number);
    if (result.release_year) form.setFieldValue('release_year', String(result.release_year));
    if (result.matched_edition_id) form.setFieldValue('edition_id', result.matched_edition_id);
    if (result.variant) form.setFieldValue('variant', result.variant);
    if (result.material) form.setFieldValue('material', result.material);
    if (result.packaging_type) form.setFieldValue('packaging_type', result.packaging_type);
    if (result.notes) form.setFieldValue('notes', result.notes);
    if (result.wiki_url) {
      const current = (form.state.values.reference_links_text ?? '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      if (!current.includes(result.wiki_url)) {
        form.setFieldValue('reference_links_text', [...current, result.wiki_url].join('\n'));
      }
    }
  };

  // Pre-fill existing car creation form once when arriving from an AI job.
  useEffect(() => {
    if (!queueJob || existing || appliedQueueJobRef.current === queueJob.id) return;
    appliedQueueJobRef.current = queueJob.id;
    if (queueJob.default_location_id) {
      form.setFieldValue('location_id', queueJob.default_location_id);
    }
    form.setFieldValue('is_public', queueJob.is_public);
    if (queueJob.extracted) {
      applyAiResult(queueJob.extracted);
    }
  }, [queueJob, existing]);

  const selectedBrandName =
    ref.diecastManufacturers.find((m) => m.id === form.state.values.diecast_manufacturer_id)
      ?.name ?? '';
  const activeWiki = getBrandWikiInfo(selectedBrandName) ?? getBrandWikiInfo('Hot Wheels')!;

  const handleFindWiki = async () => {
    const model = form.state.values.vehicle_model.trim();
    if (!model) return;
    const makeName =
      ref.vehicleManufacturers.find((m) => m.id === form.state.values.vehicle_manufacturer_id)
        ?.name ?? '';
    const q =
      makeName && !model.toLowerCase().startsWith(makeName.toLowerCase())
        ? `${makeName} ${model}`
        : model;
    setWikiSearching(true);
    try {
      const res =
        activeWiki.kind === 'matchbox'
          ? await api.wiki.searchMatchbox(q)
          : await api.wiki.searchHotWheels(q);
      setWikiResults(res.results);
      if (res.results.length === 0) {
        toast.info(`No matching ${activeWiki.label} pages found`);
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setWikiSearching(false);
    }
  };

  const vals = form.state.values;
  const unmatchedAiItems: UnmatchedAiItem[] = [];
  if (aiResult) {
    if (aiResult.diecast_manufacturer && !vals.diecast_manufacturer_id) {
      const name = aiResult.diecast_manufacturer;
      unmatchedAiItems.push({
        key: 'brand',
        kind: 'brand',
        label: name,
        onCreate: async () => {
          const created = await ref.createDiecastManufacturer.mutateAsync(name);
          form.setFieldValue('diecast_manufacturer_id', created.id);
        },
      });
    }
    if (aiResult.vehicle_manufacturer && !vals.vehicle_manufacturer_id) {
      const name = aiResult.vehicle_manufacturer;
      unmatchedAiItems.push({
        key: 'make',
        kind: 'make',
        label: name,
        onCreate: async () => {
          const created = await ref.createVehicleManufacturer.mutateAsync(name);
          form.setFieldValue('vehicle_manufacturer_id', created.id);
        },
      });
    }
    if (aiResult.scale && !vals.scale_id) {
      const label = aiResult.scale;
      unmatchedAiItems.push({
        key: 'scale',
        kind: 'scale',
        label,
        onCreate: async () => {
          const created = await ref.createScale.mutateAsync(label);
          form.setFieldValue('scale_id', created.id);
        },
      });
    }
    if (aiResult.edition && !vals.edition_id) {
      const name = aiResult.edition;
      unmatchedAiItems.push({
        key: 'edition',
        kind: 'edition',
        label: name,
        onCreate: async () => {
          const created = await ref.createEdition.mutateAsync(name);
          form.setFieldValue('edition_id', created.id);
        },
      });
    }
    if (aiResult.category && !vals.category_id) {
      const name = aiResult.category;
      unmatchedAiItems.push({
        key: 'category',
        kind: 'category',
        label: name,
        onCreate: async () => {
          const created = await ref.createCategory.mutateAsync(name);
          form.setFieldValue('category_id', created.id);
        },
      });
    }
    if (aiResult.series && !vals.series_id && vals.diecast_manufacturer_id) {
      const name = aiResult.series;
      const dmId = vals.diecast_manufacturer_id;
      unmatchedAiItems.push({
        key: 'series',
        kind: 'series',
        label: name,
        onCreate: async () => {
          const created = await ref.createSeries.mutateAsync({
            diecast_manufacturer_id: dmId,
            name,
          });
          form.setFieldValue('series_id', created.id);
        },
      });
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 overflow-x-clip px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Button variant="ghost" size="sm" className="-ml-2 mb-1" asChild>
            <Link
              to={existing ? '/cars/$carId' : queueJobId ? '/queue' : '/'}
              params={existing ? { carId: existing.id } : undefined}
            >
              <ArrowLeft size={14} />
              {existing ? 'Back to car' : queueJobId ? 'Back to AI jobs' : 'Back to garage'}
            </Link>
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {existing ? 'Edit Car' : 'Add Car'}
          </h1>
        </div>
      </div>

      {duplicates.length > 0 && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-1.5 font-semibold">
            <WarningCircle size={15} weight="fill" />
            Possible duplicate(s) already in your garage ({duplicates.length})
          </div>
          <ul className="mt-1.5 space-y-1">
            {duplicates.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-2">
                <span>
                  {d.vehicle_manufacturer_name ? `${d.vehicle_manufacturer_name} ` : ''}
                  {d.vehicle_model} · {d.diecast_manufacturer_name}
                </span>
                <Link
                  to="/cars/$carId"
                  params={{ carId: d.id }}
                  className="underline underline-offset-2 font-medium"
                >
                  Open
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void form.handleSubmit();
        }}
      >
        {/* Photos */}
        <Card>
          <CardHeader>
            <CardTitle>Photographs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {queueJob && (
              <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-3">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <Sparkle size={14} weight="fill" className="shrink-0 text-primary" />
                  <span className="font-semibold text-foreground">
                    {queueJob.image_count > 1
                      ? `From AI job (${queueJob.image_count} photos will attach; first is primary)`
                      : 'From AI job (will attach as primary photo)'}
                  </span>
                  {queueJob.confidence && (
                    <Badge variant="outline" className="capitalize text-[10px]">
                      {queueJob.confidence} confidence
                    </Badge>
                  )}
                  {queueJob.model_used && (
                    <span className="text-muted-foreground">{queueJob.model_used}</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {queueJob.images.length > 0 ? (
                    queueJob.images.map((img, idx) => (
                      <a
                        key={img.id}
                        href={getAiQueueJobImageUrl(queueJob.id, img.id, 'original')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="relative block h-20 w-28 shrink-0 overflow-hidden rounded-md border border-border bg-muted"
                        title={img.original_filename ?? `Photo ${idx + 1}`}
                      >
                        <img
                          src={getAiQueueJobImageUrl(queueJob.id, img.id, 'thumb')}
                          alt={img.original_filename ?? `Queued photo ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        {idx === 0 && (
                          <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-medium leading-none text-white">
                            Primary
                          </span>
                        )}
                      </a>
                    ))
                  ) : (
                    <a
                      href={getAiQueueMediaUrl(queueJob.id, 'original')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block h-20 w-28 shrink-0 overflow-hidden rounded-md border border-border bg-muted"
                      title="Open original photo"
                    >
                      <img
                        src={getAiQueueMediaUrl(queueJob.id, 'thumb')}
                        alt={queueJob.original_filename ?? 'Queued photo'}
                        className="h-full w-full object-cover"
                      />
                    </a>
                  )}
                </div>
                {queueJob.error_message && (
                  <p className="text-xs text-amber-800 dark:text-amber-300">
                    {queueJob.error_message}
                  </p>
                )}
                {unmatchedAiItems.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-[11px] text-muted-foreground">Add missing:</span>
                    {unmatchedAiItems.map((item) => (
                      <Button
                        key={item.key}
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-[11px]"
                        onClick={() =>
                          void item.onCreate().catch((e) => toast.error((e as Error).message))
                        }
                      >
                        <Plus size={12} weight="bold" />
                        {item.kind}: {item.label}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <ImageDropzone
              files={files}
              onChange={setFiles}
              disabled={form.state.isSubmitting}
              progress={progress}
            />
            {!queueJobId && (
              <AiIdentifyBar
                files={files}
                disabled={form.state.isSubmitting}
                defaultLocationId={vals.location_id || undefined}
                isPublic={vals.is_public}
                onQueued={() => {
                  setFiles([]);
                  void navigate({ to: '/queue' });
                }}
                onApply={applyAiResult}
                lastResult={aiResult}
                unmatchedItems={unmatchedAiItems}
                onDismissResult={() => setAiResult(null)}
              />
            )}
          </CardContent>
        </Card>

        {/* Vehicle */}
        <Card>
          <CardHeader>
            <CardTitle>Vehicle Information</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
            <form.Field name="vehicle_model">
              {(field) => (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="f-model">
                    Vehicle Model <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="f-model"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="e.g. 911 GT3 RS"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="vehicle_manufacturer_id">
              {(field) => (
                <div className="space-y-1.5">
                  <Label>Vehicle Make</Label>
                  <Combobox
                    value={field.state.value}
                    onChange={(v) => field.handleChange(v)}
                    placeholder="Porsche, Nissan…"
                    options={ref.vehicleManufacturers.map((m) => ({ value: m.id, label: m.name }))}
                    onCreate={async (name) => {
                      const created = await ref.createVehicleManufacturer.mutateAsync(name);
                      field.handleChange(created.id);
                    }}
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="category_id">
              {(field) => (
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Combobox
                    value={field.state.value}
                    onChange={(v) => field.handleChange(v)}
                    placeholder="Sports Car, JDM…"
                    options={ref.categories.map((c) => ({ value: c.id, label: c.name }))}
                    onCreate={async (name) => {
                      const created = await ref.createCategory.mutateAsync(name);
                      field.handleChange(created.id);
                    }}
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="vehicle_generation">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-gen">Generation</Label>
                  <Input
                    id="f-gen"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="992, BNR34, FD3S"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="vehicle_year">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-vyear">Production Year</Label>
                  <Input
                    id="f-vyear"
                    type="number"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="2023"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="colour">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-colour">Colour</Label>
                  <Input
                    id="f-colour"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="Guards Red"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="livery">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-livery">Livery</Label>
                  <Input
                    id="f-livery"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="Gulf, Rothmans…"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="country_of_origin">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-origin">Country of Origin</Label>
                  <Input
                    id="f-origin"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="Germany, Japan…"
                  />
                </div>
              )}
            </form.Field>
          </CardContent>
        </Card>

        {/* Diecast */}
        <Card>
          <CardHeader>
            <CardTitle>Diecast Information</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
            <form.Field name="diecast_manufacturer_id">
              {(field) => (
                <div className="space-y-1.5">
                  <Label>
                    Brand (Diecast Make) <span className="text-destructive">*</span>
                  </Label>
                  <Combobox
                    value={field.state.value}
                    onChange={(v) => {
                      field.handleChange(v);
                      form.setFieldValue('series_id', '');
                    }}
                    placeholder="Mini GT, Hot Wheels…"
                    allowClear={false}
                    options={ref.diecastManufacturers.map((m) => ({ value: m.id, label: m.name }))}
                    onCreate={async (name) => {
                      const created = await ref.createDiecastManufacturer.mutateAsync(name);
                      field.handleChange(created.id);
                    }}
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="scale_id">
              {(field) => (
                <div className="space-y-1.5">
                  <Label>Scale</Label>
                  <Combobox
                    value={field.state.value}
                    onChange={(v) => field.handleChange(v)}
                    placeholder="1:64"
                    options={ref.scales.map((s) => ({ value: s.id, label: s.label }))}
                    onCreate={async (label) => {
                      const created = await ref.createScale.mutateAsync(label);
                      field.handleChange(created.id);
                    }}
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="series_id">
              {(field) => (
                <div className="space-y-1.5">
                  <Label>Series</Label>
                  <Combobox
                    value={field.state.value}
                    onChange={(v) => field.handleChange(v)}
                    placeholder="Car Culture, Mainline…"
                    options={ref.series.map((s) => ({ value: s.id, label: s.name }))}
                    onCreate={
                      form.state.values.diecast_manufacturer_id
                        ? async (name) => {
                            const created = await ref.createSeries.mutateAsync({
                              diecast_manufacturer_id: form.state.values.diecast_manufacturer_id,
                              name,
                            });
                            field.handleChange(created.id);
                          }
                        : undefined
                    }
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="edition_id">
              {(field) => (
                <div className="space-y-1.5">
                  <Label>Edition</Label>
                  <Combobox
                    value={field.state.value}
                    onChange={(v) => field.handleChange(v)}
                    placeholder="Regular, Premium…"
                    options={ref.editions.map((ed) => ({ value: ed.id, label: ed.name }))}
                    onCreate={async (name) => {
                      const created = await ref.createEdition.mutateAsync(name);
                      field.handleChange(created.id);
                    }}
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="casting_number">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-casting">Casting Number</Label>
                  <Input
                    id="f-casting"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="GRJ92"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="product_number">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-prodno">Product Number</Label>
                  <Input
                    id="f-prodno"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="MGT00641"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="release_year">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-ryear">Release Year</Label>
                  <Input
                    id="f-ryear"
                    type="number"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="2024"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="variant">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-variant">Variant</Label>
                  <Input
                    id="f-variant"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="Weissach Package"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="material">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-mat">Material</Label>
                  <Input
                    id="f-mat"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="Diecast, Metal/Metal, Resin"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="packaging_type">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-pkg">Packaging Type</Label>
                  <Input
                    id="f-pkg"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="Carded, Box, Acrylic Case, Loose"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="production_quantity">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-pqty">Production Quantity</Label>
                  <Input
                    id="f-pqty"
                    type="number"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="3000"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="production_number">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-pnum">Individual Number</Label>
                  <Input
                    id="f-pnum"
                    type="number"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="1245"
                  />
                </div>
              )}
            </form.Field>
          </CardContent>
        </Card>

        {/* Ownership */}
        <Card>
          <CardHeader>
            <CardTitle>Ownership & Storage</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
            <form.Field name="quantity">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-qty">Quantity Owned</Label>
                  <Input
                    id="f-qty"
                    type="number"
                    min={0}
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="is_public">
              {(field) => (
                <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 sm:col-span-2">
                  <div className="space-y-0.5">
                    <Label htmlFor="f-public" className="cursor-pointer">
                      Show in Guest Portal
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Visible on your public read-only Castline Garage showcase when owned and
                      active.
                    </p>
                  </div>
                  <Switch
                    id="f-public"
                    checked={field.state.value}
                    onCheckedChange={(checked) => field.handleChange(checked)}
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="ownership_status">
              {(field) => (
                <div className="space-y-1.5">
                  <Label>Ownership Status</Label>
                  <Select
                    value={field.state.value}
                    onValueChange={(v) =>
                      field.handleChange(v as CarFormValues['ownership_status'])
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {OWNERSHIP_STATUSES.map((s) => (
                        <SelectItem key={s} value={s} className="capitalize">
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </form.Field>

            <form.Field name="location_id">
              {(field) => (
                <div className="space-y-1.5">
                  <Label>Storage Location</Label>
                  <Combobox
                    value={field.state.value}
                    onChange={(v) => field.handleChange(v)}
                    placeholder="Unassigned"
                    options={ref.locations.map((l) => ({
                      value: l.id,
                      label: l.name,
                      sublabel: l.location_type,
                    }))}
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="purchase_date">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-pdate">Purchase Date</Label>
                  <Input
                    id="f-pdate"
                    type="date"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="purchase_price">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-pprice">Purchase Price</Label>
                  <Input
                    id="f-pprice"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="28.00"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="purchase_currency">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-pcurr">Currency (ISO)</Label>
                  <Input
                    id="f-pcurr"
                    maxLength={3}
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value.toUpperCase())}
                    placeholder="NZD"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="purchased_from">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-seller">Purchased From</Label>
                  <Input
                    id="f-seller"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="Hobby store, collector swap…"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="vehicle_condition">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-vcond">Vehicle Condition</Label>
                  <Input
                    id="f-vcond"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="Mint, Near Mint, Good"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="packaging_condition">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-pcond">Packaging Condition</Label>
                  <Input
                    id="f-pcond"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="Mint, Near Mint, Loose"
                  />
                </div>
              )}
            </form.Field>
          </CardContent>
        </Card>

        {/* Additional */}
        <Card>
          <CardHeader>
            <CardTitle>Notes, Tags & Links</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form.Field name="tag_ids">
              {(field) => (
                <div className="space-y-1.5">
                  <Label>Tags</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {ref.tags.map((tag) => {
                      const active = field.state.value.includes(tag.id);
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => {
                            const next = active
                              ? field.state.value.filter((id) => id !== tag.id)
                              : [...field.state.value, tag.id];
                            field.handleChange(next);
                          }}
                          className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-foreground bg-primary text-primary-foreground'
                              : 'border-border bg-background text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {tag.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </form.Field>

            <form.Field name="notes">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="f-notes">Personal Notes</Label>
                  <Textarea
                    id="f-notes"
                    value={field.state.value ?? ''}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="Observations, condition notes, provenance…"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="reference_links_text">
              {(field) => {
                const currentLines = (field.state.value ?? '')
                  .split('\n')
                  .map((s) => s.trim())
                  .filter(Boolean);
                return (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label htmlFor="f-links">External Reference Links (one per line)</Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        disabled={wikiSearching || !form.state.values.vehicle_model.trim()}
                        onClick={() => void handleFindWiki()}
                      >
                        <MagnifyingGlass size={13} />
                        {wikiSearching ? 'Searching Wiki…' : `Find on ${activeWiki.label}`}
                      </Button>
                    </div>
                    <Textarea
                      id="f-links"
                      value={field.state.value ?? ''}
                      onChange={(e) => field.handleChange(e.target.value)}
                      placeholder="https://…"
                    />
                    {wikiResults.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {wikiResults.map((item) => {
                          const added = currentLines.includes(item.url);
                          return (
                            <Button
                              key={item.url}
                              type="button"
                              variant={added ? 'secondary' : 'outline'}
                              size="sm"
                              className="h-7 text-[11px]"
                              disabled={added}
                              onClick={() => {
                                field.handleChange([...currentLines, item.url].join('\n'));
                                toast.success(`Added ${item.title}`);
                              }}
                            >
                              <Plus size={12} weight="bold" />
                              {added ? `Linked: ${item.title}` : item.title}
                              <ArrowSquareOut size={11} className="ml-0.5 opacity-60" />
                            </Button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }}
            </form.Field>
          </CardContent>
        </Card>

        {customAttrDefs.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Custom Attributes</CardTitle>
            </CardHeader>
            <CardContent>
              <form.Field name="custom_attributes">
                {(field) => (
                  <CustomAttributesFields
                    definitions={customAttrDefs}
                    values={field.state.value ?? {}}
                    disabled={form.state.isSubmitting}
                    onChange={(next) => field.handleChange(next)}
                  />
                )}
              </form.Field>
            </CardContent>
          </Card>
        )}

        {form.state.errors.length > 0 && (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {form.state.errors.join(' ')}
          </p>
        )}

        {serverError && (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {serverError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <Button variant="outline" asChild>
            <Link
              to={existing ? '/cars/$carId' : queueJobId ? '/queue' : '/'}
              params={existing ? { carId: existing.id } : undefined}
            >
              Cancel
            </Link>
          </Button>
          {!existing && !queueJobId && (
            <Button
              type="submit"
              variant="outline"
              disabled={form.state.isSubmitting}
              onClick={() => setSaveAnother(true)}
            >
              Save & add another
            </Button>
          )}
          <Button
            type="submit"
            disabled={form.state.isSubmitting}
            onClick={() => setSaveAnother(false)}
          >
            {form.state.isSubmitting ? 'Saving…' : existing ? 'Save changes' : 'Save car'}
          </Button>
        </div>
      </form>
    </div>
  );
}
