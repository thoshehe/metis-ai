import React, { useId } from 'react';
import { cn } from '../../../lib/utils';

export interface SwitchProps {
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: React.ReactNode;
  description?: React.ReactNode;
  showStateText?: boolean;
  stateTextOn?: string;
  stateTextOff?: string;
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  'aria-disabled'?: boolean | 'true' | 'false';
}

export const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(
  (
    {
      id: customId,
      checked,
      onChange,
      disabled = false,
      label,
      description,
      showStateText = true,
      stateTextOn = 'On',
      stateTextOff = 'Off',
      className,
      'aria-label': ariaLabel,
      'aria-describedby': customDescId,
      'aria-disabled': customAriaDisabled,
    },
    ref
  ) => {
    const generatedId = useId();
    const id = customId || generatedId;
    const labelId = label ? `${id}-label` : undefined;
    const descId = description ? `${id}-desc` : undefined;
    const effectiveDescId = customDescId || descId;

    const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (disabled) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        onChange(!checked);
      }
    };

    const handleClick = () => {
      if (!disabled) {
        onChange(!checked);
      }
    };

    return (
      <div className={cn('flex items-center justify-between gap-4 font-metis-sans', className)}>
        {(label || description) && (
          <div className="flex flex-col gap-0.5 select-none cursor-pointer" onClick={handleClick}>
            {label && (
              <span id={labelId} className="text-sm font-medium text-metis-text">
                {label}
              </span>
            )}
            {description && (
              <span id={descId} className="text-xs text-metis-text-secondary">
                {description}
              </span>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 select-none">
          {showStateText && (
            <span
              aria-hidden="true"
              className={cn(
                'text-xs font-medium font-metis-sans min-w-[20px]',
                disabled ? 'text-metis-text-secondary' : 'text-metis-text'
              )}
            >
              {checked ? stateTextOn : stateTextOff}
            </span>
          )}

          <button
            ref={ref}
            id={id}
            type="button"
            role="switch"
            aria-checked={checked}
            aria-disabled={customAriaDisabled ?? (disabled ? 'true' : undefined)}
            aria-labelledby={ariaLabel ? undefined : labelId}
            aria-describedby={effectiveDescId}
            aria-label={ariaLabel || (!label && !labelId ? (checked ? stateTextOn : stateTextOff) : undefined)}
            disabled={disabled}
            onClick={handleClick}
            onKeyDown={handleKeyDown}
            className={cn(
              // Track: 36x20px (w-9 h-5), black when active, border-metis-control-border (3:1 contrast) when off
              'relative inline-flex items-center w-9 h-5 p-[1px] rounded-full transition-colors duration-200 cursor-pointer metis-focus-ring',
              checked
                ? 'bg-metis-black border border-metis-black'
                : 'bg-metis-border border border-metis-control-border',
              disabled && 'opacity-50 cursor-not-allowed pointer-events-none'
            )}
          >
            {/* Thumb: 16x16 (w-4 h-4), pure white, zero drop shadow */}
            <span
              className={cn(
                'inline-block w-4 h-4 rounded-full bg-metis-white transition-transform duration-200 ease-in-out pointer-events-none',
                checked ? 'translate-x-4' : 'translate-x-0'
              )}
            />
          </button>
        </div>
      </div>
    );
  }
);

Switch.displayName = 'Switch';

