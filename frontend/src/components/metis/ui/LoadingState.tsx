import React from 'react';
import { cn } from '../../../lib/utils';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className, ...props }) => {
  return (
    <div
      className={cn('animate-pulse motion-reduce:animate-none bg-metis-track rounded-lg', className)}
      {...props}
    />
  );
};

export interface LoadingStateProps extends React.HTMLAttributes<HTMLDivElement> {
  label?: string;
  rows?: number;
  className?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  label = 'Loading...',
  rows = 3,
  className,
  ...props
}) => {
  return (
    <div
      role="status"
      aria-label={label}
      className={cn(
        'p-6 bg-metis-white border border-metis-border rounded-xl space-y-4 font-metis-sans',
        className
      )}
      {...props}
    >
      <span className="sr-only">{label}</span>
      <div className="flex items-center gap-3">
        <Skeleton className="w-8 h-8 rounded-full flex-shrink-0" />
        <div className="space-y-1.5 flex-1">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-3 w-1/4" />
        </div>
      </div>

      <div className="space-y-2 pt-2">
        {Array.from({ length: rows }).map((_, idx) => (
          <Skeleton
            key={idx}
            className={cn('h-3', idx === rows - 1 ? 'w-3/5' : 'w-full')}
          />
        ))}
      </div>
    </div>
  );
};

