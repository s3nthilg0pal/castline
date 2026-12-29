import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  Archive,
  CarProfile,
  Gear,
  Heart,
  Moon,
  Plus,
  QrCode,
  Sparkle,
  SquaresFour,
  Stack,
  Sun,
} from '@phosphor-icons/react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command';
import { useTheme } from '@/hooks/use-theme';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import {
  carsListQueryOptions,
  locationsQueryOptions,
  smartCollectionsQueryOptions,
} from '@/lib/query-options';

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenQuickAdd: () => void;
  onOpenScanner?: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  onOpenQuickAdd,
  onOpenScanner,
}: CommandPaletteProps) {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query.trim(), 180);

  // Global Cmd/Ctrl + K shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const carsQuery = useQuery({
    ...carsListQueryOptions({ q: debouncedQuery, limit: 8, sort: 'created_desc' }),
    enabled: open && debouncedQuery.length > 0,
  });

  const smartQuery = useQuery({
    ...smartCollectionsQueryOptions(),
    enabled: open,
  });

  const locationsQuery = useQuery({
    ...locationsQueryOptions(),
    enabled: open,
  });

  const needle = query.trim().toLowerCase();

  const navItems = useMemo(
    () =>
      [
        { label: 'My Garage', to: '/' as const, icon: CarProfile, shortcut: 'G' },
        { label: 'AI Jobs', to: '/queue' as const, icon: Sparkle, shortcut: '' },
        { label: 'Favourites', to: '/favourites' as const, icon: Heart, shortcut: 'F' },
        {
          label: 'Smart Collections',
          to: '/smart-collections' as const,
          icon: Stack,
          shortcut: '',
        },
        { label: 'Storage', to: '/storage' as const, icon: Archive, shortcut: 'S' },
        { label: 'Manage Reference', to: '/manage' as const, icon: SquaresFour, shortcut: '' },
        { label: 'Settings', to: '/settings' as const, icon: Gear, shortcut: '' },
      ].filter((item) => !needle || item.label.toLowerCase().includes(needle)),
    [needle],
  );

  const locationItems = useMemo(
    () =>
      needle
        ? (locationsQuery.data ?? [])
            .filter(
              (l) =>
                l.name.toLowerCase().includes(needle) ||
                (l.short_code ?? '').toLowerCase().includes(needle),
            )
            .slice(0, 6)
        : [],
    [locationsQuery.data, needle],
  );

  const smartItems = useMemo(
    () =>
      (smartQuery.data ?? []).filter(
        (sc) =>
          !needle ||
          sc.name.toLowerCase().includes(needle) ||
          (sc.description ?? '').toLowerCase().includes(needle),
      ),
    [smartQuery.data, needle],
  );

  const showQuickAdd = !needle || 'quick add car new'.includes(needle);
  const showFullForm = !needle || 'full form add car new'.includes(needle);
  const showScanner = Boolean(onOpenScanner) && (!needle || 'scan qr code lookup'.includes(needle));
  const showThemeToggle = !needle || 'theme dark light mode appearance'.includes(needle);
  const matchedCars = debouncedQuery.length > 0 ? (carsQuery.data?.items ?? []) : [];

  const hasAnyResult =
    matchedCars.length > 0 ||
    locationItems.length > 0 ||
    navItems.length > 0 ||
    smartItems.length > 0 ||
    showQuickAdd ||
    showFullForm ||
    showScanner ||
    showThemeToggle;

  const runAndClose = (fn: () => void) => {
    onOpenChange(false);
    fn();
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} shouldFilter={false}>
      <CommandInput
        placeholder="Search cars, smart collections, or jump to a page…"
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        {!hasAnyResult && <CommandEmpty>No matching results.</CommandEmpty>}

        {debouncedQuery.length > 0 && (carsQuery.isFetching || matchedCars.length > 0) && (
          <CommandGroup heading="Cars">
            {carsQuery.isFetching && matchedCars.length === 0 ? (
              <CommandItem disabled value="loading-cars">
                Searching garage…
              </CommandItem>
            ) : (
              matchedCars.map((car) => {
                const title = car.vehicle_manufacturer_name
                  ? `${car.vehicle_manufacturer_name} ${car.vehicle_model}`
                  : car.vehicle_model;
                return (
                  <CommandItem
                    key={car.id}
                    value={`car-${car.id}`}
                    onSelect={() =>
                      runAndClose(() => {
                        void navigate({ to: '/cars/$carId', params: { carId: car.id } });
                      })
                    }
                  >
                    <CarProfile size={15} className="shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate font-medium">{title}</span>
                    <span className="ml-auto max-w-[45%] shrink-0 truncate text-xs text-muted-foreground">
                      {car.diecast_manufacturer_name}
                      {car.scale_label ? ` · ${car.scale_label}` : ''}
                    </span>
                  </CommandItem>
                );
              })
            )}
          </CommandGroup>
        )}

        {(showQuickAdd || showFullForm || showThemeToggle) && (
          <>
            {matchedCars.length > 0 && <CommandSeparator />}
            <CommandGroup heading="Actions">
              {showQuickAdd && (
                <CommandItem
                  value="action-quick-add"
                  onSelect={() => runAndClose(() => onOpenQuickAdd())}
                >
                  <Plus size={15} weight="bold" className="shrink-0" />
                  <span>Quick Add Car</span>
                </CommandItem>
              )}
              {showFullForm && (
                <CommandItem
                  value="action-full-form"
                  onSelect={() =>
                    runAndClose(() => {
                      void navigate({ to: '/cars/new' });
                    })
                  }
                >
                  <Plus size={15} className="shrink-0 text-muted-foreground" />
                  <span>Add Car (Full Form)</span>
                </CommandItem>
              )}
              {showScanner && onOpenScanner && (
                <CommandItem
                  value="action-qr-scanner"
                  onSelect={() => runAndClose(() => onOpenScanner())}
                >
                  <QrCode size={15} className="shrink-0 text-muted-foreground" />
                  <span>Scan QR / Lookup Code</span>
                </CommandItem>
              )}
              {showThemeToggle && (
                <CommandItem
                  value="action-toggle-theme"
                  onSelect={() => runAndClose(() => setTheme(theme === 'dark' ? 'light' : 'dark'))}
                >
                  {theme === 'dark' ? (
                    <Sun size={15} className="shrink-0 text-muted-foreground" />
                  ) : (
                    <Moon size={15} className="shrink-0 text-muted-foreground" />
                  )}
                  <span>Switch to {theme === 'dark' ? 'Light' : 'Dark'} mode</span>
                </CommandItem>
              )}
            </CommandGroup>
          </>
        )}

        {navItems.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Navigate">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <CommandItem
                    key={item.to}
                    value={`nav-${item.to}`}
                    onSelect={() =>
                      runAndClose(() => {
                        void navigate({ to: item.to });
                      })
                    }
                  >
                    <Icon size={15} className="shrink-0 text-muted-foreground" />
                    <span>{item.label}</span>
                    {item.shortcut && <CommandShortcut>{item.shortcut}</CommandShortcut>}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </>
        )}

        {locationItems.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Storage Locations">
              {locationItems.map((loc) => (
                <CommandItem
                  key={loc.id}
                  value={`loc-${loc.id}`}
                  onSelect={() =>
                    runAndClose(() => {
                      void navigate({
                        to: '/storage/$locationId',
                        params: { locationId: loc.id },
                      });
                    })
                  }
                >
                  <Archive size={15} className="shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">{loc.name}</span>
                  <span className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums">
                    {loc.total_car_count} cars
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {smartItems.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Smart Collections">
              {smartItems.map((sc) => (
                <CommandItem
                  key={sc.id}
                  value={`smart-${sc.id}`}
                  onSelect={() =>
                    runAndClose(() => {
                      void navigate({
                        to: '/smart-collections/$collectionId',
                        params: { collectionId: sc.id },
                      });
                    })
                  }
                >
                  <Stack size={15} className="shrink-0 text-muted-foreground" />
                  <span className="truncate">{sc.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
