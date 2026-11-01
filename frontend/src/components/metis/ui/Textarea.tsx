import React, { useId } from 'react';
import { TriangleAlert } from 'lucide-react';
import { cn } from '../../../lib/utils';

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
  isMono?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      id: customId,
      className,
      label,
      helperText,
      error,
      isMono = false,
      disabled,
      required,
      rows = 3,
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

        <textarea
          ref={ref}
          id={id}
          rows={rows}
          disabled={disabled}
          required={required}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'w-full min-h-[88px] p-3 bg-metis-white rounded-lg text-sm text-metis-text placeholder:text-metis-text-secondary',
            'metis-focus-ring transition-colors duration-150 resize-y',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            hasError ? 'border-2 border-metis-black' : 'border border-metis-control-border',
            isMono && 'font-metis-mono tabular-nums',
            className
          )}
          {...props}
        />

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

Textarea.displayName = 'Textarea';

