import React from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from './Button';

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState = React.forwardRef<HTMLDivElement, EmptyStateProps>(
  (
    {
      icon,
      title,
      description,
      actionLabel,
      onAction,
      action,
      className,
      ...props
    },
    ref
  ) => {
    return (
      <div
        ref={ref}
        className={cn(
          'flex flex-col items-center justify-center text-center p-8 border border-dashed border-metis-border rounded-xl bg-metis-white font-metis-sans',
          className
        )}
        {...props}
      >
        <div className="w-10 h-10 rounded-full bg-metis-surface-subtle border border-metis-border flex items-center justify-center text-metis-text-secondary mb-3">
          {icon || <Inbox className="w-5 h-5 stroke-[1.75]" />}
        </div>

        <h3 className="text-base font-semibold text-metis-text tracking-tight mb-1">
          {title}
        </h3>

        {description && (
          <p className="text-sm text-metis-text-secondary max-w-sm mb-4">
            {description}
          </p>
        )}

        {action
          ? action
          : actionLabel && onAction && (
              <Button variant="primary" size="sm" onClick={onAction}>
                {actionLabel}
              </Button>
            )}
      </div>
    );
  }
);

EmptyState.displayName = 'EmptyState';

