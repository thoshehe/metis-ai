import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/utils';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
  description?: string;
}

export interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  layoutIdPrefix?: string;
}

const sizeStyles = {
  sm: 'p-1 text-xs',
  md: 'p-1.5 text-sm',
  lg: 'p-2 text-base',
};

const optionPadding = {
  sm: 'py-1.5 px-3 text-xs',
  md: 'py-2 px-4 text-sm',
  lg: 'py-2.5 px-5 text-base',
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
  size = 'md',
  layoutIdPrefix = 'segmented-active-pill',
}: SegmentedControlProps<T>) {
  return (
    <div
      className={cn(
        'relative inline-flex items-center rounded-2xl bg-[var(--input-bg)] backdrop-blur-md border border-[var(--border)] p-1 w-full justify-between select-none shadow-inner',
        sizeStyles[size],
        className
      )}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={cn(
              'relative z-10 flex-1 min-w-0 flex items-center justify-center gap-2 font-medium rounded-xl transition-all duration-200 text-center cursor-pointer',
              optionPadding[size],
              isSelected
                ? 'text-[var(--text-primary)] font-bold shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-glass)]'
            )}
          >
            {isSelected && (
              <motion.div
                layoutId={layoutIdPrefix}
                className="absolute inset-0 bg-[var(--surface-elevated)] rounded-xl shadow-md border border-[var(--border-strong)] z-[-1]"
                transition={{ type: 'spring', stiffness: 450, damping: 32 }}
              />
            )}
            {option.icon && (
              <span className={cn('inline-flex items-center shrink-0', isSelected ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]')}>
                {option.icon}
              </span>
            )}
            <span className="truncate whitespace-nowrap">{option.label}</span>
            {option.badge !== undefined && (
              <span
                className={cn(
                  'px-1.5 py-0.5 text-[10px] font-bold rounded-full shrink-0',
                  isSelected
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-accent)]'
                    : 'bg-[var(--border)] text-[var(--text-muted)]'
                )}
              >
                {option.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
