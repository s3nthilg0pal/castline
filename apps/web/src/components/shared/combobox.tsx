import { useMemo, useState } from 'react';
import { CaretUpDown, Check, MagnifyingGlass, Plus, X } from '@phosphor-icons/react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface ComboboxOption {
  value: string;
  label: string;
  sublabel?: string;
}

export interface ComboboxProps {
  id?: string;
  options: ComboboxOption[];
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  allowClear?: boolean;
  onCreate?: (label: string) => Promise<void> | void;
  createLabel?: (label: string) => string;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

export function Combobox({
  id,
  options,
  value,
  onChange,
  placeholder = 'Select…',
  searchPlaceholder = 'Search…',
  emptyText = 'No matches found.',
  allowClear = true,
  onCreate,
  createLabel,
  disabled,
  className,
  'aria-label': ariaLabel,
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);

  const selected = useMemo(() => options.find((o) => o.value === value), [options, value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) => o.label.toLowerCase().includes(q) || o.sublabel?.toLowerCase().includes(q),
    );
  }, [options, query]);

  const exactExists = useMemo(() => {
    const q = query.trim().toLowerCase();
    return !q || options.some((o) => o.label.toLowerCase() === q);
  }, [options, query]);

  const handleCreate = async () => {
    const name = query.trim();
    if (!name || !onCreate) return;
    setCreating(true);
    try {
      await onCreate(name);
      setQuery('');
      setOpen(false);
    } finally {
      setCreating(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel}
          disabled={disabled}
          className={cn(
            'w-full min-w-0 justify-between font-normal px-3 bg-background hover:bg-background',
            !selected && 'text-muted-foreground',
            className,
          )}
        >
          <span className="truncate">{selected ? selected.label : placeholder}</span>
          <span className="flex items-center gap-1 shrink-0">
            {allowClear && selected && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear selection"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.stopPropagation();
                    onChange('');
                  }
                }}
                className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X size={12} />
              </span>
            )}
            <CaretUpDown size={14} className="text-muted-foreground" />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] sm:min-w-[220px] max-w-[calc(100vw-2rem)] p-1.5">
        <div className="flex items-center gap-2 border-b border-border px-2 pb-1.5 mb-1">
          <MagnifyingGlass size={14} className="text-muted-foreground shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full min-w-0 bg-transparent text-base md:text-sm outline-none placeholder:text-muted-foreground"
            autoFocus
          />
        </div>
        <div className="max-h-56 overflow-y-auto space-y-0.5">
          {filtered.length === 0 ? (
            <p className="px-2 py-3 text-center text-xs text-muted-foreground">{emptyText}</p>
          ) : (
            filtered.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setQuery('');
                  setOpen(false);
                }}
                className={cn(
                  'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent cursor-pointer',
                  opt.value === value && 'bg-accent/70 font-medium',
                )}
              >
                <Check
                  size={13}
                  weight="bold"
                  className={cn('shrink-0', opt.value === value ? 'opacity-100' : 'opacity-0')}
                />
                <span className="truncate flex-1">{opt.label}</span>
                {opt.sublabel && (
                  <span className="text-xs text-muted-foreground truncate">{opt.sublabel}</span>
                )}
              </button>
            ))
          )}
          {onCreate && query.trim() && !exactExists && (
            <button
              type="button"
              disabled={creating}
              onClick={() => void handleCreate()}
              className="mt-1 flex w-full items-center gap-2 rounded-sm border-t border-border px-2 pt-2 pb-1.5 text-left text-sm font-medium text-foreground hover:bg-accent cursor-pointer disabled:opacity-50"
            >
              <Plus size={14} weight="bold" />
              <span className="truncate">
                {createLabel ? createLabel(query.trim()) : `Add "${query.trim()}"`}
              </span>
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
