import React from 'react';
import { TriangleAlert } from 'lucide-react';
import { cn } from '../../../lib/utils';

export interface FormErrorProps extends React.HTMLAttributes<HTMLDivElement> {
  id?: string;
  message?: string | null;
  className?: string;
}

/**
 * Shared Monochrome Validation Error Component.
 * Adheres strictly to DESIGN.md Section 1 line 28 & AGENTS.md Section 2:
 * Lucide TriangleAlert in black, error text in 12px font, role="alert".
 */
export const FormError = React.forwardRef<HTMLDivElement, FormErrorProps>(
  ({ id, message, className, ...props }, ref) => {
    if (!message) return null;

    return (
      <div
        ref={ref}
        id={id}
        role="alert"
        aria-live="polite"
        className={cn(
          'flex items-center gap-1.5 text-xs font-medium text-metis-text mt-0.5 font-metis-sans select-none',
          className
        )}
        {...props}
      >
        <TriangleAlert
          aria-hidden="true"
          className="w-3.5 h-3.5 text-metis-text flex-shrink-0 stroke-[2]"
        />
        <span>{message}</span>
      </div>
    );
  }
);

FormError.displayName = 'FormError';

