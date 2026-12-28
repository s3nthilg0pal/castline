import { useEffect, useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnOrderState,
  type ColumnSizingState,
  type VisibilityState,
} from '@tanstack/react-table';
import {
  ArrowLeft,
  ArrowRight,
  CaretDown,
  CaretUp,
  CarProfile,
  Columns,
  Heart,
} from '@phosphor-icons/react';
import type { CarSummary, SortOption } from '@castline/api-client';
import { getCarImageUrl } from '@castline/api-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn, formatMoney, getEditionBadgeClasses } from '@/lib/utils';

const TABLE_PREFS_KEY = 'castline.tablePrefs';

interface TablePrefs {
  columnVisibility?: VisibilityState;
  columnOrder?: ColumnOrderState;
  columnSizing?: ColumnSizingState;
  pageSize?: number;
}

function loadTablePrefs(): TablePrefs {
  try {
    const raw = localStorage.getItem(TABLE_PREFS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as TablePrefs;
  } catch {
    return {};
  }
}

function saveTablePrefs(prefs: TablePrefs) {
  try {
    localStorage.setItem(TABLE_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

const DEFAULT_COLUMN_ORDER = [
  'select',
  'photo',
  'model',
  'vehicle_manufacturer_name',
  'diecast_manufacturer_name',
  'scale_label',
  'series_name',
  'edition_name',
  'colour',
  'release_year',
  'casting_number',
  'location_name',
  'quantity',
  'ownership_status',
  'purchase_date',
  'purchase_price',
  'is_favourite',
];

const DEFAULT_VISIBILITY: VisibilityState = {
  series_name: true,
  colour: true,
  release_year: true,
  casting_number: false,
  ownership_status: false,
  purchase_date: false,
  purchase_price: false,
};

const SORTABLE_COLUMNS: Record<string, { asc: SortOption; desc: SortOption }> = {
  model: { asc: 'model_asc', desc: 'model_desc' },
  vehicle_manufacturer_name: { asc: 'vehicle_mfr_asc', desc: 'vehicle_mfr_desc' },
  diecast_manufacturer_name: { asc: 'diecast_mfr_asc', desc: 'diecast_mfr_desc' },
  release_year: { asc: 'release_year_asc', desc: 'release_year_desc' },
  purchase_date: { asc: 'purchase_date_asc', desc: 'purchase_date_desc' },
  purchase_price: { asc: 'purchase_price_asc', desc: 'purchase_price_desc' },
};

const COLUMN_LABELS: Record<string, string> = {
  photo: 'Photo',
  model: 'Model',
  vehicle_manufacturer_name: 'Vehicle Make',
  diecast_manufacturer_name: 'Brand',
  scale_label: 'Scale',
  series_name: 'Series',
  edition_name: 'Edition',
  colour: 'Colour',
  release_year: 'Year',
  casting_number: 'Casting #',
  location_name: 'Location',
  quantity: 'Qty',
  ownership_status: 'Status',
  purchase_date: 'Purchased',
  purchase_price: 'Price',
  is_favourite: 'Fav',
};

export interface CarTableViewProps {
  items: CarSummary[];
  total: number;
  pageIndex: number;
  pageSize: number;
  sort: SortOption;
  isFetching?: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onSelectPage: (ids: string[], select: boolean) => void;
  onSortChange: (sort: SortOption) => void;
  onPageChange: (pageIndex: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onToggleFavourite: (id: string, nextValue: boolean) => void;
}

export function CarTableView({
  items,
  total,
  pageIndex,
  pageSize,
  sort,
  isFetching,
  selectedIds,
  onToggleSelect,
  onSelectPage,
  onSortChange,
  onPageChange,
  onPageSizeChange,
  onToggleFavourite,
}: CarTableViewProps) {
  const [prefs] = useState<TablePrefs>(() => loadTablePrefs());
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(
    () => prefs.columnVisibility ?? DEFAULT_VISIBILITY,
  );
  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>(() => {
    const saved = prefs.columnOrder;
    if (saved && Array.isArray(saved) && saved.length > 0) {
      const merged = [...saved];
      for (const col of DEFAULT_COLUMN_ORDER) {
        if (!merged.includes(col)) merged.push(col);
      }
      return merged;
    }
    return DEFAULT_COLUMN_ORDER;
  });
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>(
    () => prefs.columnSizing ?? {},
  );

  useEffect(() => {
    saveTablePrefs({ columnVisibility, columnOrder, columnSizing, pageSize });
  }, [columnVisibility, columnOrder, columnSizing, pageSize]);

  const allPageSelected = items.length > 0 && items.every((c) => selectedIds.has(c.id));
  const somePageSelected = items.some((c) => selectedIds.has(c.id)) && !allPageSelected;

  const columns = useMemo<ColumnDef<CarSummary>[]>(
    () => [
      {
        id: 'select',
        size: 40,
        minSize: 36,
        enableResizing: false,
        header: () => (
          <Checkbox
            checked={allPageSelected ? true : somePageSelected ? 'indeterminate' : false}
            onCheckedChange={(checked) =>
              onSelectPage(
                items.map((i) => i.id),
                checked,
              )
            }
            aria-label="Select all rows on page"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={selectedIds.has(row.original.id)}
            onCheckedChange={() => onToggleSelect(row.original.id)}
            aria-label={`Select ${row.original.vehicle_model}`}
          />
        ),
      },
      {
        id: 'photo',
        header: 'Photo',
        size: 64,
        minSize: 56,
        enableResizing: false,
        cell: ({ row }) => {
          const car = row.original;
          const url = car.primary_image_id ? getCarImageUrl(car.primary_image_id, 'thumb') : null;
          return (
            <Link
              to="/cars/$carId"
              params={{ carId: car.id }}
              className="block h-9 w-12 overflow-hidden rounded bg-muted"
            >
              {url ? (
                <img
                  src={url}
                  alt={car.vehicle_model}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-muted-foreground/50">
                  <CarProfile size={15} weight="duotone" />
                </div>
              )}
            </Link>
          );
        },
      },
      {
        id: 'model',
        accessorKey: 'vehicle_model',
        header: 'Model',
        size: 210,
        minSize: 130,
        cell: ({ row }) => (
          <Link
            to="/cars/$carId"
            params={{ carId: row.original.id }}
            className="font-medium text-foreground hover:underline underline-offset-4 truncate block"
          >
            {row.original.vehicle_model}
          </Link>
        ),
      },
      {
        id: 'vehicle_manufacturer_name',
        accessorKey: 'vehicle_manufacturer_name',
        header: 'Vehicle Make',
        size: 130,
        minSize: 90,
        cell: ({ getValue }) => (
          <span className="text-muted-foreground truncate block">
            {(getValue() as string | null) ?? '—'}
          </span>
        ),
      },
      {
        id: 'diecast_manufacturer_name',
        accessorKey: 'diecast_manufacturer_name',
        header: 'Brand',
        size: 130,
        minSize: 90,
        cell: ({ getValue }) => <span className="truncate block">{String(getValue() ?? '')}</span>,
      },
      {
        id: 'scale_label',
        accessorKey: 'scale_label',
        header: 'Scale',
        size: 80,
        minSize: 64,
        cell: ({ getValue }) => {
          const val = getValue() as string | null;
          return val ? (
            <Badge variant="outline" className="tabular-nums">
              {val}
            </Badge>
          ) : (
            <span className="text-muted-foreground">—</span>
          );
        },
      },
      {
        id: 'series_name',
        accessorKey: 'series_name',
        header: 'Series',
        size: 140,
        minSize: 90,
        cell: ({ getValue }) => (
          <span className="text-muted-foreground truncate block">
            {(getValue() as string | null) ?? '—'}
          </span>
        ),
      },
      {
        id: 'edition_name',
        accessorKey: 'edition_name',
        header: 'Edition',
        size: 130,
        minSize: 90,
        cell: ({ row }) => {
          const name = row.original.edition_name;
          if (!name) return <span className="text-muted-foreground">—</span>;
          return (
            <Badge className={getEditionBadgeClasses(row.original.edition_color)}>{name}</Badge>
          );
        },
      },
      {
        id: 'colour',
        accessorKey: 'colour',
        header: 'Colour',
        size: 110,
        minSize: 80,
        cell: ({ getValue }) => (
          <span className="text-muted-foreground truncate block">
            {(getValue() as string | null) ?? '—'}
          </span>
        ),
      },
      {
        id: 'release_year',
        accessorKey: 'release_year',
        header: 'Year',
        size: 76,
        minSize: 64,
        cell: ({ getValue }) => (
          <span className="tabular-nums text-muted-foreground">
            {(getValue() as number | null) ?? '—'}
          </span>
        ),
      },
      {
        id: 'casting_number',
        accessorKey: 'casting_number',
        header: 'Casting #',
        size: 100,
        minSize: 80,
        cell: ({ getValue }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {(getValue() as string | null) ?? '—'}
          </span>
        ),
      },
      {
        id: 'location_name',
        accessorKey: 'location_name',
        header: 'Location',
        size: 140,
        minSize: 90,
        cell: ({ getValue }) => (
          <span className="text-muted-foreground truncate block">
            {(getValue() as string | null) ?? '—'}
          </span>
        ),
      },
      {
        id: 'quantity',
        accessorKey: 'quantity',
        header: 'Qty',
        size: 64,
        minSize: 52,
        cell: ({ getValue }) => (
          <span className="tabular-nums font-medium">{String(getValue() ?? 1)}</span>
        ),
      },
      {
        id: 'ownership_status',
        accessorKey: 'ownership_status',
        header: 'Status',
        size: 96,
        minSize: 76,
        cell: ({ getValue }) => (
          <span className="capitalize text-xs text-muted-foreground">
            {String(getValue() ?? 'owned')}
          </span>
        ),
      },
      {
        id: 'purchase_date',
        accessorKey: 'purchase_date',
        header: 'Purchased',
        size: 110,
        minSize: 90,
        cell: ({ getValue }) => (
          <span className="tabular-nums text-xs text-muted-foreground">
            {(getValue() as string | null) ?? '—'}
          </span>
        ),
      },
      {
        id: 'purchase_price',
        accessorKey: 'purchase_price',
        header: 'Price',
        size: 100,
        minSize: 80,
        cell: ({ row }) => (
          <span className="tabular-nums text-xs text-muted-foreground">
            {formatMoney(row.original.purchase_price, row.original.purchase_currency) ?? '—'}
          </span>
        ),
      },
      {
        id: 'is_favourite',
        header: 'Fav',
        size: 56,
        minSize: 48,
        enableResizing: false,
        cell: ({ row }) => {
          const car = row.original;
          return (
            <button
              type="button"
              aria-label={car.is_favourite ? 'Remove from favourites' : 'Add to favourites'}
              aria-pressed={car.is_favourite}
              onClick={() => onToggleFavourite(car.id, !car.is_favourite)}
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded hover:bg-accent cursor-pointer',
                car.is_favourite ? 'text-rose-500' : 'text-muted-foreground',
              )}
            >
              <Heart size={15} weight={car.is_favourite ? 'fill' : 'regular'} />
            </button>
          );
        },
      },
    ],
    [
      allPageSelected,
      somePageSelected,
      items,
      selectedIds,
      onSelectPage,
      onToggleSelect,
      onToggleFavourite,
    ],
  );

  const table = useReactTable({
    data: items,
    columns,
    state: { columnVisibility, columnOrder, columnSizing },
    onColumnVisibilityChange: setColumnVisibility,
    onColumnOrderChange: setColumnOrder,
    onColumnSizingChange: setColumnSizing,
    columnResizeMode: 'onChange',
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
  });

  const moveColumn = (colId: string, dir: -1 | 1) => {
    setColumnOrder((prev) => {
      const idx = prev.indexOf(colId);
      const target = idx + dir;
      if (idx <= 0 || target <= 0 || target >= prev.length) return prev;
      const next = [...prev];
      const tmp = next[idx]!;
      next[idx] = next[target]!;
      next[target] = tmp;
      return next;
    });
  };

  const handleSortClick = (colId: string) => {
    const def = SORTABLE_COLUMNS[colId];
    if (!def) return;
    if (sort === def.asc) onSortChange(def.desc);
    else onSortChange(def.asc);
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const startRow = total === 0 ? 0 : pageIndex * pageSize + 1;
  const endRow = Math.min(total, pageIndex * pageSize + items.length);

  const configurableCols = columnOrder.filter((id) => id !== 'select' && id in COLUMN_LABELS);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground tabular-nums">
          {total > 0 ? `Showing ${startRow}–${endRow} of ${total}` : '0 results'}
          {isFetching ? ' · Refreshing…' : ''}
        </p>

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm">
              <Columns size={14} />
              Columns
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-64 p-2">
            <p className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
              Show, hide & reorder columns
            </p>
            <div className="mt-1 max-h-72 space-y-0.5 overflow-y-auto">
              {configurableCols.map((colId, idx) => {
                const col = table.getColumn(colId);
                if (!col) return null;
                return (
                  <div
                    key={colId}
                    className="flex items-center justify-between gap-2 rounded px-2 py-1 text-xs hover:bg-accent"
                  >
                    <label className="flex flex-1 cursor-pointer items-center gap-2">
                      <Checkbox
                        checked={col.getIsVisible()}
                        onCheckedChange={(checked) => col.toggleVisibility(checked)}
                        aria-label={`Toggle ${COLUMN_LABELS[colId]} column`}
                      />
                      <span>{COLUMN_LABELS[colId]}</span>
                    </label>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        aria-label={`Move ${COLUMN_LABELS[colId]} left`}
                        onClick={() => moveColumn(colId, -1)}
                        className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowLeft size={12} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === configurableCols.length - 1}
                        aria-label={`Move ${COLUMN_LABELS[colId]} right`}
                        onClick={() => moveColumn(colId, 1)}
                        className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowRight size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 border-t border-border pt-2">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-full text-xs"
                onClick={() => {
                  setColumnOrder(DEFAULT_COLUMN_ORDER);
                  setColumnVisibility(DEFAULT_VISIBILITY);
                  setColumnSizing({});
                }}
              >
                Reset layout
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="max-h-[70vh] overflow-auto">
          <Table className="table-fixed" style={{ minWidth: table.getTotalSize() }}>
            <TableHeader className="sticky top-0 z-10 bg-muted/95 backdrop-blur-xs">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id} className="hover:bg-transparent">
                  {headerGroup.headers.map((header) => {
                    const sortDef = SORTABLE_COLUMNS[header.id];
                    const isAsc = sortDef && sort === sortDef.asc;
                    const isDesc = sortDef && sort === sortDef.desc;
                    return (
                      <TableHead
                        key={header.id}
                        style={{ width: header.getSize() }}
                        className="relative select-none"
                      >
                        {header.isPlaceholder ? null : sortDef ? (
                          <button
                            type="button"
                            onClick={() => handleSortClick(header.id)}
                            className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {isAsc && <CaretUp size={11} weight="bold" />}
                            {isDesc && <CaretDown size={11} weight="bold" />}
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}

                        {header.column.getCanResize() && (
                          <div
                            onMouseDown={header.getResizeHandler()}
                            onTouchStart={header.getResizeHandler()}
                            className={cn(
                              'absolute right-0 top-0 h-full w-1.5 cursor-col-resize select-none touch-none hover:bg-primary/40',
                              header.column.getIsResizing() && 'bg-primary',
                            )}
                          />
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={selectedIds.has(row.original.id) ? 'selected' : undefined}
                  className={cn(row.original.archived_at && 'opacity-65')}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} style={{ width: cell.column.getSize() }}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Rows per page</span>
          <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
            <SelectTrigger className="h-8 w-[72px] text-xs" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="25">25</SelectItem>
              <SelectItem value="50">50</SelectItem>
              <SelectItem value="100">100</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground tabular-nums">
            Page {pageIndex + 1} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={pageIndex === 0}
            onClick={() => onPageChange(pageIndex - 1)}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={pageIndex + 1 >= totalPages}
            onClick={() => onPageChange(pageIndex + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
