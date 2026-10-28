import React, { useId } from 'react';
import { ChevronDown, TriangleAlert } from 'lucide-react';
import { cn } from '../../../lib/utils';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  label?: string;
  helperText?: string;
  error?: string;
  options?: SelectOption[];
  isMono?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      id: customId,
      className,
      label,
      helperText,
      error,
      options,
      children,
      isMono = false,
      disabled,
      required,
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
      helperText && !hasError ? helperId : null,
    ]
      .filter(Boolean)
      .join(' ') || undefined;

    return (
      <div className="flex flex-col gap-1.5 w-full font-metis-sans">
        {label && (
          <label
            htmlFor={id}
            className="text-xs font-semibold text-[#1A1C1C] select-none flex items-center justify-between"
          >
            <span>{label}</span>
            {required && (
              <span className="text-[#5E5E5E] font-normal text-xs">(required)</span>
            )}
          </label>
        )}

        <div className="relative flex items-center">
          <select
            ref={ref}
            id={id}
            disabled={disabled}
            required={required}
            aria-invalid={hasError ? true : undefined}
            aria-describedby={describedBy}
            className={cn(
              'w-full h-10 pl-3 pr-9 bg-white rounded-lg text-sm text-[#1A1C1C] appearance-none cursor-pointer',
              'metis-focus-ring transition-colors duration-150',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              hasError ? 'border-2 border-black' : 'border border-[#747878]',
              isMono && 'font-metis-mono tabular-nums',
              className
            )}
            {...props}
          >
            {options
              ? options.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    disabled={opt.disabled}
                    className="bg-white text-[#1A1C1C]"
                  >
                    {opt.label}
                  </option>
                ))
              : children}
          </select>

          <ChevronDown className="w-4 h-4 text-[#5E5E5E] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 stroke-[2]" />
        </div>

        {/* Validation Error: monochrome 2px border, TriangleAlert icon, message directly below */}
        {hasError && (
          <div
            id={errorId}
            role="alert"
            className="flex items-center gap-1.5 text-xs font-medium text-[#1A1C1C] mt-0.5"
          >
            <TriangleAlert className="w-3.5 h-3.5 text-[#1A1C1C] flex-shrink-0 stroke-[2]" />
            <span>{error}</span>
          </div>
        )}

        {/* Helper text when no error */}
        {!hasError && helperText && (
          <p id={helperId} className="text-xs text-[#5E5E5E] mt-0.5">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Select.displayName = 'Select';
