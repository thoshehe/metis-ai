import React from 'react';
import { cn } from '../../../lib/utils';

export type ChipVariant = 'selectable' | 'subtle' | 'solid' | 'outline';

export interface ChipProps extends React.HTMLAttributes<HTMLElement> {
  variant?: ChipVariant;
  selected?: boolean;
  onSelect?: () => void;
  disabled?: boolean;
  isMono?: boolean;
  icon?: React.ReactNode;
}

export const Chip = React.forwardRef<HTMLElement, ChipProps>(
  (
    {
      className,
      variant = 'selectable',
      selected = false,
      onSelect,
      disabled = false,
      isMono = false,
      icon,
      children,
      ...props
    },
    ref
  ) => {
    const isInteractive = variant === 'selectable' || Boolean(onSelect);

    if (isInteractive) {
      return (
        <button
          ref={ref as React.Ref<HTMLButtonElement>}
          type="button"
          disabled={disabled}
          aria-pressed={selected}
          onClick={disabled ? undefined : onSelect}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-md text-xs transition-colors duration-150 select-none cursor-pointer metis-focus-ring',
            'px-3 py-1.5',
            selected
              ? 'bg-metis-black border border-metis-black text-metis-white font-semibold shadow-sm'
              : 'bg-metis-white border border-metis-control-border text-metis-text font-medium hover:bg-metis-surface-subtle',
            isMono ? 'font-metis-mono tabular-nums' : 'font-metis-sans',
            disabled && 'opacity-50 pointer-events-none cursor-not-allowed',
            className
          )}
          {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
        >
          {icon && <span className="flex-shrink-0">{icon}</span>}
          <span>{children}</span>
        </button>
      );
    }

    // Static badge chip styles
    const badgeStyles: Record<Exclude<ChipVariant, 'selectable'>, string> = {
      subtle: 'bg-metis-surface-subtle border border-metis-border text-metis-text font-medium',
      solid: 'bg-metis-black border border-metis-black text-metis-white font-semibold',
      outline: 'bg-transparent border border-metis-control-border text-metis-text font-medium',
    };

    return (
      <span
        ref={ref as React.Ref<HTMLSpanElement>}
        className={cn(
          'inline-flex items-center gap-1 rounded-md text-xs px-2 py-0.5 select-none',
          badgeStyles[variant as Exclude<ChipVariant, 'selectable'>] || badgeStyles.subtle,
          isMono ? 'font-metis-mono tabular-nums' : 'font-metis-sans',
          className
        )}
        {...props}
      >
        {icon && <span className="flex-shrink-0">{icon}</span>}
        <span>{children}</span>
      </span>
    );
  }
);

Chip.displayName = 'Chip';

/**
 * Duration chips strictly matching DESIGN.md Section 1:
 * '30m', '1h', '90m', '2h', 'Custom'.
 */
export const DURATION_OPTIONS = ['30m', '1h', '90m', '2h', 'Custom'] as const;
export type DurationOption = (typeof DURATION_OPTIONS)[number];

export interface DurationChipGroupProps {
  options?: readonly string[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
  disabled?: boolean;
}

export const DurationChipGroup: React.FC<DurationChipGroupProps> = ({
  options = DURATION_OPTIONS,
  value,
  onChange,
  className,
  disabled = false,
}) => {
  return (
    <div
      role="group"
      aria-label="Select task duration"
      className={cn('flex flex-wrap items-center gap-2', className)}
    >
      {options.map((option) => (
        <Chip
          key={option}
          variant="selectable"
          selected={option === value}
          onSelect={() => onChange(option)}
          disabled={disabled}
          isMono={option !== 'Custom'}
        >
          {option}
        </Chip>
      ))}
    </div>
  );
};

