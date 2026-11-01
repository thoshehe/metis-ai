import React, { useId } from 'react';
import { TriangleAlert } from 'lucide-react';
import { cn } from '../../../lib/utils';

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  helperText?: string;
  error?: string;
  leftElement?: React.ReactNode;
  rightElement?: React.ReactNode;
  isMono?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      id: customId,
      className,
      label,
      helperText,
      error,
      leftElement,
      rightElement,
      isMono = false,
      disabled,
      required,
      type = 'text',
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const id = customId || generatedId;
    const errorId = `${id}-error`;
    const helperId = `${id}-helper`;

    const hasError = Boolean(error);
    const describedBy = [
      hasError ? errorId : null,
      helperText ? helperId : null,
    ]
      .filter(Boolean)
      .join(' ') || undefined;

    return (
      <div className="flex flex-col gap-1.5 w-full font-metis-sans">
        {label && (
          <label
            htmlFor={id}
            className="text-xs font-semibold text-metis-text select-none flex items-center justify-between"
          >
            <span>{label}</span>
            {required && (
              <span className="text-metis-text-secondary font-normal text-xs">(required)</span>
            )}
          </label>
        )}

        <div className="relative flex items-center">
          {leftElement && (
            <div className="absolute left-3 flex items-center pointer-events-none text-metis-text-secondary">
              {leftElement}
            </div>
          )}

          <input
            ref={ref}
            id={id}
            type={type}
            disabled={disabled}
            required={required}
            aria-invalid={hasError ? true : undefined}
            aria-describedby={describedBy}
            className={cn(
              'w-full h-10 px-3 bg-metis-white rounded-lg text-sm text-metis-text placeholder:text-metis-text-secondary',
              'metis-focus-ring transition-colors duration-150',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              // Control border or 2px black border on validation error (DESIGN.md)
              hasError ? 'border-2 border-metis-black' : 'border border-metis-control-border',
              leftElement ? 'pl-9' : 'pl-3',
              rightElement ? 'pr-9' : 'pr-3',
              isMono && 'font-metis-mono tabular-nums',
              className
            )}
            {...props}
          />

          {rightElement && (
            <div className="absolute right-3 flex items-center pointer-events-none text-metis-text-secondary">
              {rightElement}
            </div>
          )}
        </div>

        {/* Validation Error: monochrome 2px border, TriangleAlert icon, message directly below */}
        {hasError && (
          <div
            id={errorId}
            role="alert"
            className="flex items-center gap-1.5 text-xs font-medium text-metis-text mt-0.5"
          >
            <TriangleAlert className="w-3.5 h-3.5 text-metis-text flex-shrink-0 stroke-[2]" />
            <span>{error}</span>
          </div>
        )}

        {/* Helper text */}
        {helperText && (
          <p id={helperId} className="text-xs text-metis-text-secondary mt-0.5">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

