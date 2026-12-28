import type { CustomAttributeDefinition } from '@castline/api-client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

export type CustomAttributeValues = Record<string, string | number | boolean | string[] | null>;

export function parseCustomAttributes(raw?: string | null): CustomAttributeValues {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as CustomAttributeValues;
    }
  } catch {
    // Ignore malformed JSON
  }
  return {};
}

export function serializeCustomAttributes(values: CustomAttributeValues): string {
  const cleaned: Record<string, string | number | boolean | string[]> = {};
  for (const [key, val] of Object.entries(values)) {
    if (val === undefined || val === null || val === '') continue;
    if (Array.isArray(val) && val.length === 0) continue;
    cleaned[key] = val;
  }
  return JSON.stringify(cleaned);
}

export function formatCustomAttributeValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (Array.isArray(val)) return val.map(String).join(', ');
  return String(val);
}

export interface CustomAttributesFieldsProps {
  definitions: CustomAttributeDefinition[];
  values: CustomAttributeValues;
  onChange: (next: CustomAttributeValues) => void;
  disabled?: boolean;
}

const NONE_VALUE = '__none__';

export function CustomAttributesFields({
  definitions,
  values,
  onChange,
  disabled,
}: CustomAttributesFieldsProps) {
  if (definitions.length === 0) return null;

  const setVal = (key: string, nextVal: string | number | boolean | string[] | null) => {
    onChange({ ...values, [key]: nextVal });
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {definitions.map((def) => {
        const rawVal = values[def.key];
        const fieldId = `ca-${def.key}`;

        if (def.value_type === 'boolean') {
          return (
            <div
              key={def.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5"
            >
              <Label htmlFor={fieldId} className="text-sm font-medium cursor-pointer">
                {def.label}
                {def.is_required && <span className="ml-0.5 text-destructive">*</span>}
              </Label>
              <Switch
                id={fieldId}
                checked={rawVal === true}
                disabled={disabled}
                onCheckedChange={(checked) => setVal(def.key, checked)}
              />
            </div>
          );
        }

        if (def.value_type === 'single_select') {
          const strVal = typeof rawVal === 'string' && rawVal ? rawVal : NONE_VALUE;
          return (
            <div key={def.id} className="space-y-1.5">
              <Label htmlFor={fieldId}>
                {def.label}
                {def.is_required && <span className="ml-0.5 text-destructive">*</span>}
              </Label>
              <Select
                value={strVal}
                disabled={disabled}
                onValueChange={(v) => setVal(def.key, v === NONE_VALUE ? null : v)}
              >
                <SelectTrigger id={fieldId}>
                  <SelectValue placeholder={`Select ${def.label.toLowerCase()}`} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE_VALUE}>— None —</SelectItem>
                  {def.options.map((opt) => (
                    <SelectItem key={opt} value={opt}>
                      {opt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          );
        }

        if (def.value_type === 'multi_select') {
          const selected = Array.isArray(rawVal) ? rawVal.map(String) : [];
          return (
            <div key={def.id} className="space-y-1.5 sm:col-span-2">
              <Label>
                {def.label}
                {def.is_required && <span className="ml-0.5 text-destructive">*</span>}
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {def.options.map((opt) => {
                  const active = selected.includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        const next = active
                          ? selected.filter((x) => x !== opt)
                          : [...selected, opt];
                        setVal(def.key, next);
                      }}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50',
                        active
                          ? 'border-foreground bg-primary text-primary-foreground'
                          : 'border-border bg-background text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        }

        if (def.value_type === 'number') {
          return (
            <div key={def.id} className="space-y-1.5">
              <Label htmlFor={fieldId}>
                {def.label}
                {def.is_required && <span className="ml-0.5 text-destructive">*</span>}
              </Label>
              <Input
                id={fieldId}
                type="number"
                step="any"
                disabled={disabled}
                value={
                  typeof rawVal === 'number' || typeof rawVal === 'string' ? String(rawVal) : ''
                }
                onChange={(e) => {
                  const v = e.target.value;
                  setVal(def.key, v === '' ? null : Number(v));
                }}
              />
            </div>
          );
        }

        if (def.value_type === 'date') {
          return (
            <div key={def.id} className="space-y-1.5">
              <Label htmlFor={fieldId}>
                {def.label}
                {def.is_required && <span className="ml-0.5 text-destructive">*</span>}
              </Label>
              <Input
                id={fieldId}
                type="date"
                disabled={disabled}
                value={typeof rawVal === 'string' ? rawVal : ''}
                onChange={(e) => setVal(def.key, e.target.value || null)}
              />
            </div>
          );
        }

        return (
          <div key={def.id} className="space-y-1.5">
            <Label htmlFor={fieldId}>
              {def.label}
              {def.is_required && <span className="ml-0.5 text-destructive">*</span>}
            </Label>
            <Input
              id={fieldId}
              disabled={disabled}
              value={typeof rawVal === 'string' ? rawVal : ''}
              onChange={(e) => setVal(def.key, e.target.value || null)}
            />
          </div>
        );
      })}
    </div>
  );
}
