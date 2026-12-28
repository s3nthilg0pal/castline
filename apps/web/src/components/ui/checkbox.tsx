import * as React from 'react';
import { Check, Minus } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

export interface CheckboxProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'onChange'
> {
  checked: boolean | 'indeterminate';
  onCheckedChange: (checked: boolean) => void;
}

export const Checkbox = React.forwardRef<HTMLButtonElement, CheckboxProps>(
  ({ checked, onCheckedChange, className, disabled, ...props }, ref) => {
    const isChecked = checked === true;
    const isIndeterminate = checked === 'indeterminate';
    return (
      <button
        ref={ref}
        type="button"
        role="checkbox"
        aria-checked={isIndeterminate ? 'mixed' : isChecked}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          onCheckedChange(!isChecked);
        }}
        className={cn(
          'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border border-input bg-background text-primary-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
          (isChecked || isIndeterminate) && 'border-primary bg-primary',
          className,
        )}
        {...props}
      >
        {isChecked && <Check size={11} weight="bold" />}
        {isIndeterminate && <Minus size={11} weight="bold" />}
      </button>
    );
  },
);
Checkbox.displayName = 'Checkbox';
