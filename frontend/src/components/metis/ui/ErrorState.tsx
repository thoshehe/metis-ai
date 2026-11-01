import React from 'react';
import { TriangleAlert, RotateCcw } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from './Button';

export interface ErrorStateProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export const ErrorState = React.forwardRef<HTMLDivElement, ErrorStateProps>(
  (
    {
      title = 'Something went wrong',
      message = 'An unexpected error occurred while loading this view. You can try refreshing.',
      onRetry,
      retryLabel = 'Retry',
      className,
      ...props
    },
    ref
  ) => {
    return (
      <div
        ref={ref}
        role="alert"
        aria-live="polite"
        className={cn(
          'flex flex-col items-center justify-center text-center p-8 border border-metis-border rounded-xl bg-metis-white font-metis-sans',
          className
        )}
        {...props}
      >
        <div className="w-10 h-10 rounded-full bg-metis-surface-subtle border border-metis-border flex items-center justify-center text-metis-text mb-3">
          <TriangleAlert className="w-5 h-5 stroke-[2]" />
        </div>

        <h3 className="text-base font-semibold text-metis-text tracking-tight mb-1">
          {title}
        </h3>

        {message && (
          <p className="text-sm text-metis-text-secondary max-w-sm mb-4">
            {message}
          </p>
        )}

        {onRetry && (
          <Button
            variant="primary"
            size="sm"
            onClick={onRetry}
            leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
          >
            {retryLabel}
          </Button>
        )}
      </div>
    );
  }
);

ErrorState.displayName = 'ErrorState';

