import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ArrowSquareOut,
  CarProfile,
  CaretLeft,
  CaretRight,
  Check,
  Copy,
  Heart,
  MagnifyingGlass,
  MapPin,
  Moon,
  Sun,
  X,
} from '@phosphor-icons/react';
import {
  guestApi,
  resolvePublicMediaUrl,
  type PublicCarDetail,
  type PublicCarSummary,
  type PublicImage,
  type PublicLocationDetail,
  type PublicLocationSummary,
  type PublicSummary,
} from './lib/api';
import { formatReferenceLabel } from './lib/wiki';

type Route =
  | { page: 'garage' }
  | { page: 'car'; carId: string }
  | { page: 'storage' }
  | { page: 'location'; locationId: string }
  | { page: 'lookup'; code: string };

function parsePath(pathname: string): Route {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const carMatch = /^\/cars\/([^/]+)$/.exec(clean);
  if (carMatch?.[1]) return { page: 'car', carId: decodeURIComponent(carMatch[1]) };
  if (clean === '/storage') return { page: 'storage' };
  const locMatch = /^\/storage\/([^/]+)$/.exec(clean);
  if (locMatch?.[1]) return { page: 'location', locationId: decodeURIComponent(locMatch[1]) };
  const lookupMatch = /^\/lookup\/([^/]+)$/.exec(clean);
  if (lookupMatch?.[1]) return { page: 'lookup', code: decodeURIComponent(lookupMatch[1]) };
  return { page: 'garage' };
}

function useRouter() {
  const [path, setPath] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string, replace = false) => {
    if (typeof window === 'undefined') return;
    if (replace) window.history.replaceState(null, '', to);
    else window.history.pushState(null, '', to);
    setPath(to);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  return { route: useMemo(() => parsePath(path), [path]), navigate, path };
}

function useGuestTheme() {
  const [dark, setDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false,
  );
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('castline.guest.theme', next ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  };
  return { dark, toggle };
}

function CarTile({ car, onOpen }: { car: PublicCarSummary; onOpen: (to: string) => void }) {
  const title = car.vehicle_manufacturer_name
    ? `${car.vehicle_manufacturer_name} ${car.vehicle_model}`
    : car.vehicle_model;
  const thumb = resolvePublicMediaUrl(car.primary_thumb_url);

  return (
    <a
      href={`/cars/${car.id}`}
      onClick={(e) => {
        e.preventDefault();
        onOpen(`/cars/${car.id}`);
      }}
      className="group overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-primary/40 hover:shadow-sm"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
        {thumb ? (
          <img
            src={thumb}
            alt={title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground/50">
            <CarProfile size={36} weight="duotone" />
          </div>
        )}
        {car.is_favourite && (
          <span
            className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-background/90 text-rose-500 shadow-xs"
            title="Favourite"
          >
            <Heart size={14} weight="fill" />
          </span>
        )}
        {car.scale_label && (
          <span className="absolute bottom-2 left-2 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-white tabular-nums">
            {car.scale_label}
          </span>
        )}
      </div>
      <div className="space-y-1 p-3">
        <p className="truncate text-sm font-semibold tracking-tight text-foreground">{title}</p>
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="truncate">
            {car.diecast_manufacturer_name}
            {car.release_year ? ` · ${car.release_year}` : ''}
          </span>
          {car.quantity > 1 && <span className="shrink-0 tabular-nums">×{car.quantity}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-1 pt-0.5">
          {car.edition_name && (
            <span className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-medium text-accent-foreground">
              {car.edition_name}
            </span>
          )}
          {car.colour && (
            <span className="truncate text-[10px] text-muted-foreground">{car.colour}</span>
          )}
        </div>
      </div>
    </a>
  );
}

function Lightbox({
  images,
  index,
  title,
  onClose,
  onChange,
}: {
  images: PublicImage[];
  index: number;
  title: string;
  onClose: () => void;
  onChange: (next: number) => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && images.length > 1) onChange((index + 1) % images.length);
      if (e.key === 'ArrowLeft' && images.length > 1)
        onChange((index - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [images.length, index, onChange, onClose]);

  const active = images[index];
  const src = resolvePublicMediaUrl(active?.original_url);
  if (!active || !src) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} full-screen photo`}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close viewer"
        className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 cursor-pointer"
      >
        <X size={20} />
      </button>
      {images.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange((index - 1 + images.length) % images.length);
            }}
            aria-label="Previous photo"
            className="absolute left-4 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25 cursor-pointer"
          >
            <CaretLeft size={22} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange((index + 1) % images.length);
            }}
            aria-label="Next photo"
            className="absolute right-4 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25 cursor-pointer"
          >
            <CaretRight size={22} />
          </button>
        </>
      )}
      <img
        src={src}
        alt={title}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] max-w-[92vw] rounded-lg object-contain"
      />
    </div>
  );
}

function GaragePage({ onOpen }: { onOpen: (to: string) => void }) {
  const [summary, setSummary] = useState<PublicSummary | null>(null);
  const [items, setItems] = useState<PublicCarSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [dmId, setDmId] = useState('');
  const [vmId, setVmId] = useState('');
  const [scaleId, setScaleId] = useState('');
  const [editionId, setEditionId] = useState('');
  const [favOnly, setFavOnly] = useState(false);
  const [sort, setSort] = useState('created_desc');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    let alive = true;
    guestApi
      .summary()
      .then((s) => {
        if (alive) setSummary(s);
      })
      .catch(() => {
        // handled by cars fetch error banner
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    guestApi
      .cars({
        q: debouncedQ || undefined,
        diecast_manufacturer_id: dmId || undefined,
        vehicle_manufacturer_id: vmId || undefined,
        scale_id: scaleId || undefined,
        edition_id: editionId || undefined,
        is_favourite: favOnly || undefined,
        sort,
        limit: 24,
        offset: 0,
      })
      .then((res) => {
        if (!alive) return;
        setItems(res.items);
        setTotal(res.total);
        setHasMore(res.has_more);
      })
      .catch((err: Error) => {
        if (alive) setError(err.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [debouncedQ, dmId, vmId, scaleId, editionId, favOnly, sort]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const res = await guestApi.cars({
        q: debouncedQ || undefined,
        diecast_manufacturer_id: dmId || undefined,
        vehicle_manufacturer_id: vmId || undefined,
        scale_id: scaleId || undefined,
        edition_id: editionId || undefined,
        is_favourite: favOnly || undefined,
        sort,
        limit: 24,
        offset: items.length,
      });
      setItems((prev) => [...prev, ...res.items]);
      setTotal(res.total);
      setHasMore(res.has_more);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingMore(false);
    }
  };

  const hasFilters = Boolean(q || dmId || vmId || scaleId || editionId || favOnly);
  const clearFilters = () => {
    setQ('');
    setDmId('');
    setVmId('');
    setScaleId('');
    setEditionId('');
    setFavOnly(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {summary?.portal_title ?? 'Castline Garage'}
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {summary
              ? `${summary.total_entries.toLocaleString()} unique models · ${summary.total_quantity.toLocaleString()} total cars · Read-only showcase`
              : 'Read-only diecast model car showcase'}
          </p>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <MagnifyingGlass
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search models, makes, brands, series…"
              className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-base sm:text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort cars"
            className="h-9 rounded-md border border-input bg-background px-2.5 text-base sm:text-sm text-foreground"
          >
            <option value="created_desc">Recently added</option>
            <option value="model_asc">Model A–Z</option>
            <option value="vehicle_mfr_asc">Make A–Z</option>
            <option value="diecast_mfr_asc">Brand A–Z</option>
            <option value="release_year_desc">Release year (newest)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={dmId}
            onChange={(e) => setDmId(e.target.value)}
            aria-label="Filter by brand"
            className="h-8 rounded-md border border-input bg-background px-2 text-base sm:text-xs text-foreground"
          >
            <option value="">All brands</option>
            {(summary?.diecast_manufacturers ?? []).map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.car_count})
              </option>
            ))}
          </select>
          <select
            value={vmId}
            onChange={(e) => setVmId(e.target.value)}
            aria-label="Filter by vehicle make"
            className="h-8 rounded-md border border-input bg-background px-2 text-base sm:text-xs text-foreground"
          >
            <option value="">All makes</option>
            {(summary?.vehicle_manufacturers ?? []).map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.car_count})
              </option>
            ))}
          </select>
          <select
            value={scaleId}
            onChange={(e) => setScaleId(e.target.value)}
            aria-label="Filter by scale"
            className="h-8 rounded-md border border-input bg-background px-2 text-base sm:text-xs text-foreground"
          >
            <option value="">All scales</option>
            {(summary?.scales ?? []).map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.car_count})
              </option>
            ))}
          </select>
          <select
            value={editionId}
            onChange={(e) => setEditionId(e.target.value)}
            aria-label="Filter by edition"
            className="h-8 rounded-md border border-input bg-background px-2 text-base sm:text-xs text-foreground"
          >
            <option value="">All editions</option>
            {(summary?.editions ?? []).map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.car_count})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setFavOnly((v) => !v)}
            className={`inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium cursor-pointer transition-colors ${
              favOnly
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                : 'border-input bg-background text-muted-foreground hover:text-foreground'
            }`}
          >
            <Heart size={13} weight={favOnly ? 'fill' : 'regular'} />
            Favourites
          </button>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-8 px-2 text-xs font-medium text-primary hover:underline cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="aspect-[4/3] animate-pulse bg-muted" />
              <div className="space-y-2 p-3">
                <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-16 text-center">
          <CarProfile size={40} weight="duotone" className="text-muted-foreground/60" />
          <p className="mt-3 text-sm font-medium text-foreground">No cars found</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Try clearing your search or filter selection.
          </p>
        </div>
      ) : (
        <>
          <p className="text-xs text-muted-foreground tabular-nums">
            Showing {items.length} of {total}
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
            {items.map((car) => (
              <CarTile key={car.id} car={car} onOpen={onOpen} />
            ))}
          </div>
          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void loadMore()}
                className="h-9 rounded-md border border-border bg-card px-5 text-sm font-medium text-foreground hover:bg-accent cursor-pointer disabled:opacity-60"
              >
                {loadingMore ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: string | number | null | undefined }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/50 py-2 text-sm last:border-b-0">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium text-foreground break-words">{value}</dd>
    </div>
  );
}

function CarDetailPage({ carId, onOpen }: { carId: string; onOpen: (to: string) => void }) {
  const [car, setCar] = useState<PublicCarDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    setActiveIdx(0);
    guestApi
      .car(carId)
      .then((c) => {
        if (alive) setCar(c);
      })
      .catch((err: Error) => {
        if (alive) setError(err.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [carId]);

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">Loading car details…</div>
    );
  }
  if (error || !car) {
    return (
      <div className="space-y-4 py-12 text-center">
        <p className="text-sm font-medium text-foreground">{error ?? 'Car not found'}</p>
        <button
          type="button"
          onClick={() => onOpen('/')}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-accent cursor-pointer"
        >
          <ArrowLeft size={14} />
          Back to garage
        </button>
      </div>
    );
  }

  const title = car.vehicle_manufacturer_name
    ? `${car.vehicle_manufacturer_name} ${car.vehicle_model}`
    : car.vehicle_model;

  let links: string[] = [];
  try {
    const parsed = JSON.parse(car.reference_links) as unknown;
    if (Array.isArray(parsed)) links = parsed.filter((u): u is string => typeof u === 'string');
  } catch {
    links = [];
  }

  const activeImage = car.images[activeIdx] ?? car.images[0];
  const heroSrc = resolvePublicMediaUrl(activeImage?.original_url ?? activeImage?.thumb_url);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onOpen('/');
          }}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={15} />
          Back to garage
        </a>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-accent cursor-pointer"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? 'Link copied' : 'Share link'}
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <div className="relative overflow-hidden rounded-xl border border-border bg-muted aspect-[4/3]">
            {heroSrc ? (
              <button
                type="button"
                onClick={() => setLightboxIdx(activeIdx)}
                className="block h-full w-full cursor-zoom-in"
                aria-label="Open full-screen photo"
              >
                <img src={heroSrc} alt={title} className="h-full w-full object-cover" />
              </button>
            ) : (
              <div className="flex h-full w-full items-center justify-center text-muted-foreground/50">
                <CarProfile size={56} weight="duotone" />
              </div>
            )}
          </div>
          {car.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {car.images.map((img, i) => {
                const src = resolvePublicMediaUrl(img.thumb_url);
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveIdx(i)}
                    className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 cursor-pointer ${
                      i === activeIdx ? 'border-brand-track' : 'border-transparent opacity-75'
                    }`}
                  >
                    {src && (
                      <img
                        src={src}
                        alt={`${title} ${i + 1}`}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              {car.scale_label && (
                <span className="rounded-md border border-border bg-card px-2 py-0.5 text-xs font-medium tabular-nums">
                  {car.scale_label}
                </span>
              )}
              {car.edition_name && (
                <span className="rounded-md bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
                  {car.edition_name}
                </span>
              )}
              {car.is_favourite && (
                <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/10 px-2 py-0.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                  <Heart size={12} weight="fill" />
                  Favourite
                </span>
              )}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {car.diecast_manufacturer_name}
              {car.series_name ? ` · ${car.series_name}` : ''}
              {car.release_year ? ` · ${car.release_year}` : ''}
            </p>
            {car.location_id && car.location_name && (
              <a
                href={`/storage/${car.location_id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onOpen(`/storage/${car.location_id}`);
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground hover:bg-accent"
              >
                <MapPin size={13} className="text-brand-track" />
                {car.location_name}
              </a>
            )}
          </div>

          {car.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {car.tags.map((t) => (
                <span
                  key={t.id}
                  className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs text-muted-foreground"
                >
                  {t.name}
                </span>
              ))}
            </div>
          )}

          <div className="rounded-xl border border-border bg-card p-4">
            <h2 className="mb-1 text-sm font-semibold text-foreground">Vehicle</h2>
            <dl>
              <MetaRow label="Manufacturer" value={car.vehicle_manufacturer_name} />
              <MetaRow label="Model" value={car.vehicle_model} />
              <MetaRow label="Generation" value={car.vehicle_generation} />
              <MetaRow label="Year" value={car.vehicle_year} />
              <MetaRow label="Category" value={car.category_name} />
              <MetaRow label="Colour" value={car.colour} />
              <MetaRow label="Livery" value={car.livery} />
              <MetaRow label="Origin" value={car.country_of_origin} />
            </dl>
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <h2 className="mb-1 text-sm font-semibold text-foreground">Diecast Details</h2>
            <dl>
              <MetaRow label="Brand" value={car.diecast_manufacturer_name} />
              <MetaRow label="Scale" value={car.scale_label} />
              <MetaRow label="Series" value={car.series_name} />
              <MetaRow label="Release Year" value={car.release_year} />
              <MetaRow label="Casting #" value={car.casting_number} />
              <MetaRow label="Product #" value={car.product_number} />
              <MetaRow label="Edition" value={car.edition_name} />
              <MetaRow label="Variant" value={car.variant} />
              <MetaRow label="Material" value={car.material} />
              <MetaRow label="Packaging" value={car.packaging_type} />
              <MetaRow
                label="Production Run"
                value={
                  car.production_quantity
                    ? car.production_number
                      ? `#${car.production_number} of ${car.production_quantity}`
                      : `${car.production_quantity} pcs`
                    : null
                }
              />
              <MetaRow label="Quantity" value={car.quantity} />
              <MetaRow label="Code" value={car.short_code} />
            </dl>
          </div>

          {links.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-4">
              <h2 className="mb-2 text-sm font-semibold text-foreground">References</h2>
              <ul className="space-y-1.5">
                {links.map((url) => (
                  <li key={url}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm text-primary underline underline-offset-4 hover:text-primary/80 break-all"
                    >
                      <ArrowSquareOut size={14} className="shrink-0" />
                      {formatReferenceLabel(url)}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {car.related.length > 0 && (
        <section className="space-y-3 border-t border-border pt-6">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">Related Cars</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
            {car.related.map((rel) => (
              <CarTile key={rel.id} car={rel} onOpen={onOpen} />
            ))}
          </div>
        </section>
      )}

      {lightboxIdx !== null && (
        <Lightbox
          images={car.images}
          index={lightboxIdx}
          title={title}
          onClose={() => setLightboxIdx(null)}
          onChange={setLightboxIdx}
        />
      )}
    </div>
  );
}

function StoragePage({ onOpen }: { onOpen: (to: string) => void }) {
  const [locations, setLocations] = useState<PublicLocationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    guestApi
      .locations()
      .then((res) => {
        if (alive) setLocations(res);
      })
      .catch((err: Error) => {
        if (alive) setError(err.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (loading) {
    return <div className="py-12 text-center text-sm text-muted-foreground">Loading displays…</div>;
  }
  if (error) {
    return (
      <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Display Locations</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Browse cabinets, shelves, and display cases.
        </p>
      </div>
      {locations.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
          No display locations shared yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
          {locations.map((loc) => {
            const thumb = resolvePublicMediaUrl(loc.primary_thumb_url);
            return (
              <a
                key={loc.id}
                href={`/storage/${loc.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onOpen(`/storage/${loc.id}`);
                }}
                className="group overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-primary/40 hover:shadow-sm"
              >
                <div className="aspect-[16/9] w-full overflow-hidden bg-muted">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={loc.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted-foreground/50">
                      <Archive size={36} weight="duotone" />
                    </div>
                  )}
                </div>
                <div className="p-3.5">
                  <p className="truncate font-semibold text-foreground">{loc.name}</p>
                  <p className="mt-0.5 text-xs capitalize text-muted-foreground">
                    {loc.location_type.replace(/_/g, ' ')} · {loc.total_car_count} car
                    {loc.total_car_count === 1 ? '' : 's'}
                  </p>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}

function LocationDetailPage({
  locationId,
  onOpen,
}: {
  locationId: string;
  onOpen: (to: string) => void;
}) {
  const [loc, setLoc] = useState<PublicLocationDetail | null>(null);
  const [cars, setCars] = useState<PublicCarSummary[]>([]);
  const [includeSub, setIncludeSub] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    Promise.all([
      guestApi.location(locationId),
      guestApi.cars({ location_id: locationId, include_descendants: includeSub, limit: 60 }),
    ])
      .then(([l, c]) => {
        if (!alive) return;
        setLoc(l);
        setCars(c.items);
      })
      .catch((err: Error) => {
        if (alive) setError(err.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [locationId, includeSub]);

  if (loading) {
    return <div className="py-12 text-center text-sm text-muted-foreground">Loading location…</div>;
  }
  if (error || !loc) {
    return (
      <div className="space-y-4 py-12 text-center">
        <p className="text-sm font-medium">{error ?? 'Location not found'}</p>
        <button
          type="button"
          onClick={() => onOpen('/storage')}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-accent cursor-pointer"
        >
          <ArrowLeft size={14} />
          Back to displays
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <a
            href="/storage"
            onClick={(e) => {
              e.preventDefault();
              onOpen('/storage');
            }}
            className="hover:text-foreground"
          >
            Displays
          </a>
          {loc.ancestors.map((a) => (
            <span key={a.id} className="inline-flex items-center gap-1.5">
              <span>/</span>
              <a
                href={`/storage/${a.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onOpen(`/storage/${a.id}`);
                }}
                className="hover:text-foreground"
              >
                {a.name}
              </a>
            </span>
          ))}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{loc.name}</h1>
        <p className="text-sm text-muted-foreground">
          {loc.direct_car_count} direct · {loc.total_car_count} total car
          {loc.total_car_count === 1 ? '' : 's'}
          {loc.description ? ` · ${loc.description}` : ''}
        </p>
      </div>

      {loc.children.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {loc.children.map((ch) => (
            <a
              key={ch.id}
              href={`/storage/${ch.id}`}
              onClick={(e) => {
                e.preventDefault();
                onOpen(`/storage/${ch.id}`);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent"
            >
              <Archive size={13} className="text-brand-track" />
              {ch.name} ({ch.total_car_count})
            </a>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-foreground">Cars ({cars.length})</h2>
        {loc.children.length > 0 && (
          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={includeSub}
              onChange={(e) => setIncludeSub(e.target.checked)}
            />
            Include sub-locations
          </label>
        )}
      </div>

      {cars.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
          No cars in this display location.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
          {cars.map((car) => (
            <CarTile key={car.id} car={car} onOpen={onOpen} />
          ))}
        </div>
      )}
    </div>
  );
}

function LookupRedirect({
  code,
  onOpen,
}: {
  code: string;
  onOpen: (to: string, r?: boolean) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    guestApi
      .lookup(code)
      .then((res) => onOpen(res.url_path, true))
      .catch((err: Error) => setError(err.message));
  }, [code, onOpen]);

  if (error) {
    return (
      <div className="space-y-4 py-12 text-center">
        <p className="text-sm font-medium">{error}</p>
        <button
          type="button"
          onClick={() => onOpen('/')}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-accent cursor-pointer"
        >
          Back to garage
        </button>
      </div>
    );
  }
  return <div className="py-12 text-center text-sm text-muted-foreground">Opening {code}…</div>;
}

export function App() {
  const { route, navigate } = useRouter();
  const { dark, toggle } = useGuestTheme();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <div
        className="h-[3px] w-full bg-gradient-to-r from-[var(--brand-flame)] via-[var(--brand-track)] to-[var(--brand-gold)]"
        aria-hidden="true"
      />
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-5">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="flex items-center gap-2 font-semibold tracking-tight text-foreground"
            >
              <img src="/favicon.svg" alt="" className="h-7 w-7 rounded-md shrink-0" />
              <span className="text-sm">Castline Garage</span>
            </a>
            <nav className="flex items-center gap-1" aria-label="Guest navigation">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/');
                }}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  route.page === 'garage' || route.page === 'car'
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Garage
              </a>
              <a
                href="/storage"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/storage');
                }}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  route.page === 'storage' || route.page === 'location'
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Displays
              </a>
            </nav>
          </div>
          <button
            type="button"
            onClick={toggle}
            aria-label="Toggle theme"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:text-foreground cursor-pointer"
          >
            {dark ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {route.page === 'garage' && <GaragePage onOpen={navigate} />}
        {route.page === 'car' && <CarDetailPage carId={route.carId} onOpen={navigate} />}
        {route.page === 'storage' && <StoragePage onOpen={navigate} />}
        {route.page === 'location' && (
          <LocationDetailPage locationId={route.locationId} onOpen={navigate} />
        )}
        {route.page === 'lookup' && <LookupRedirect code={route.code} onOpen={navigate} />}
      </main>

      <footer className="border-t border-border py-4 text-center text-xs text-muted-foreground">
        Shared read-only showcase · Powered by Castline
      </footer>
    </div>
  );
}
