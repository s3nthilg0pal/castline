import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMoney(price: string | null | undefined, currency: string): string | null {
  if (!price) return null;
  const num = Number(price);
  if (Number.isNaN(num)) return `${currency} ${price}`;
  try {
    return new Intl.NumberFormat('en-NZ', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${currency} ${num.toFixed(2)}`;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getEditionBadgeClasses(color?: string | null): string {
  switch (color) {
    case 'amber':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300';
    case 'yellow':
      return 'border-yellow-500/30 bg-yellow-500/10 text-yellow-800 dark:text-yellow-300';
    case 'rose':
      return 'border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-300';
    case 'emerald':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300';
    case 'indigo':
      return 'border-indigo-500/30 bg-indigo-500/10 text-indigo-800 dark:text-indigo-300';
    case 'violet':
      return 'border-violet-500/30 bg-violet-500/10 text-violet-800 dark:text-violet-300';
    case 'cyan':
      return 'border-cyan-500/30 bg-cyan-500/10 text-cyan-800 dark:text-cyan-300';
    default:
      return 'border-border bg-secondary text-secondary-foreground';
  }
}
