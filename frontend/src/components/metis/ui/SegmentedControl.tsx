import React, { useRef } from 'react';
import { cn } from '../../../lib/utils';

export interface SegmentedControlOption<T extends string = string> {
  value: T;
  label: React.ReactNode;
  disabled?: boolean;
  isMono?: boolean;
}

export interface SegmentedControlProps<T extends string = string> {
  id?: string;
  name?: string;
  label?: string;
  options: SegmentedControlOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  disabled?: boolean;
  'aria-label'?: string;
}

export function SegmentedControl<T extends string = string>({
  id,
  name,
  label,
  options,
  value,
  onChange,
  className,
  disabled = false,
  'aria-label': ariaLabel,
}: SegmentedControlProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    if (disabled) return;

    let targetIndex = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      targetIndex = (currentIndex + 1) % options.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      targetIndex = (currentIndex - 1 + options.length) % options.length;
    } else if (e.key === 'Home') {
      e.preventDefault();
      targetIndex = 0;
    } else if (e.key === 'End') {
      e.preventDefault();
      targetIndex = options.length - 1;
    }

    if (targetIndex !== -1) {
      const nextOption = options[targetIndex];
      if (nextOption && !nextOption.disabled) {
        onChange(nextOption.value);
        // Focus the target button
        const buttons = containerRef.current?.querySelectorAll<HTMLButtonElement>('button[role="radio"]');
        buttons?.[targetIndex]?.focus();
      }
    }
  };

  return (
    <div className={cn('inline-flex flex-col items-start gap-1.5 font-metis-sans', className)}>
      {label && (
        <span id={id ? `${id}-label` : undefined} className="text-xs font-semibold text-metis-text select-none">
          {label}
        </span>
      )}

      <div
        ref={containerRef}
        id={id}
        role="radiogroup"
        data-name={name}
        aria-label={ariaLabel || label}
        aria-labelledby={label && id ? `${id}-label` : undefined}
        aria-disabled={disabled || undefined}
        className={cn(
          'inline-flex p-1 bg-metis-surface-subtle border border-metis-control-border rounded-lg gap-1 select-none',
          disabled && 'opacity-50 pointer-events-none'
        )}
      >
        {options.map((option, idx) => {
          const isSelected = option.value === value;
          const isDisabled = disabled || option.disabled;

          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={isDisabled}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => !isDisabled && onChange(option.value)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={cn(
                'px-3 py-1 rounded-md text-xs transition-colors duration-150 cursor-pointer metis-focus-ring flex items-center justify-center gap-1.5',
                isSelected
                  ? 'bg-metis-black text-metis-white font-semibold shadow-sm'
                  : 'bg-transparent text-metis-text-secondary font-medium hover:text-metis-text',
                option.isMono ? 'font-metis-mono tabular-nums' : 'font-metis-sans',
                isDisabled && 'cursor-not-allowed opacity-50'
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
