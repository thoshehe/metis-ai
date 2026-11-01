import React from 'react';
import { cn } from '../../../lib/utils';

export type ProgressBarSize = 'sm' | 'md' | 'lg';

export interface ProgressBarProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
  max?: number;
  bufferValue?: number;
  overageValue?: number;
  size?: ProgressBarSize;
  showLabel?: boolean;
  label?: string;
  valueLabel?: string;
  ariaLabel?: string;
}

export const ProgressBar = React.forwardRef<HTMLDivElement, ProgressBarProps>(
  (
    {
      className,
      value,
      max = 100,
      bufferValue = 0,
      overageValue = 0,
      size = 'md',
      showLabel = false,
      label,
      valueLabel,
      ariaLabel,
      ...props
    },
    ref
  ) => {
    const validMax = max > 0 ? max : 100;
    const clampedValue = Math.max(0, Math.min(value, validMax));
    const percent = Math.round((clampedValue / validMax) * 100);

    const clampedBuffer = Math.max(0, Math.min(bufferValue, validMax - clampedValue));
    const bufferPercent = Math.round((clampedBuffer / validMax) * 100);

    const clampedOverage = Math.max(0, overageValue);
    const overagePercent = Math.min(100 - percent - bufferPercent, Math.round((clampedOverage / validMax) * 100));

    const heightStyles: Record<ProgressBarSize, string> = {
      sm: 'h-1.5',
      md: 'h-2.5',
      lg: 'h-4',
    };

    return (
      <div className={cn('w-full font-metis-sans', className)} {...props}>
        {(label || showLabel || valueLabel) && (
          <div className="flex items-center justify-between text-xs mb-1.5 select-none">
            {label && <span className="font-medium text-metis-text">{label}</span>}
            <span className="font-metis-mono tabular-nums text-metis-text-secondary ml-auto">
              {valueLabel || `${percent}%`}
            </span>
          </div>
        )}

        <div
          ref={ref}
          role="progressbar"
          aria-valuenow={clampedValue}
          aria-valuemin={0}
          aria-valuemax={validMax}
          aria-valuetext={valueLabel || `${percent}%`}
          aria-label={ariaLabel || label}
          className={cn(
            'w-full bg-metis-track rounded-full overflow-hidden flex relative select-none',
            heightStyles[size]
          )}
        >
          {/* Main completed progress fill (solid black) */}
          <div
            className="h-full bg-metis-black transition-all duration-300"
            style={{ width: `${percent}%` }}
          />

          {/* Buffer progress fill (subtle control-border fill) */}
          {bufferPercent > 0 && (
            <div
              className="h-full bg-metis-control-border transition-all duration-300"
              style={{ width: `${bufferPercent}%` }}
            />
          )}

          {/* Overage / Risk deficit fill (shared hatched pattern) */}
          {overagePercent > 0 && (
            <div
              className="h-full metis-hatch transition-all duration-300"
              style={{ width: `${overagePercent}%` }}
            />
          )}
        </div>
      </div>
    );
  }
);

ProgressBar.displayName = 'ProgressBar';

