import React from 'react';
import { Card, CardVariant } from './Card';
import { cn } from '../../lib/utils';

export interface StatTileProps {
  label: string;
  value: string | number;
  subValue?: string;
  variant?: CardVariant;
  icon?: React.ReactNode;
  trend?: {
    text: string;
    isPositive?: boolean;
  };
  className?: string;
}

export const StatTile: React.FC<StatTileProps> = ({
  label,
  value,
  subValue,
  variant = 'glass',
  icon,
  trend,
  className,
}) => {
  return (
    <Card variant={variant} className={cn('flex flex-col justify-between p-4 sm:p-5', className)}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-semibold text-ink-muted uppercase tracking-wider">{label}</span>
        {icon && <div className="text-ink/60">{icon}</div>}
      </div>
      <div>
        <div className="flex items-baseline gap-1.5 flex-wrap">
          <span className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-ink">{value}</span>
          {subValue && <span className="text-xs font-medium text-ink-muted">{subValue}</span>}
        </div>
        {trend && (
          <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-ink-muted">
            <span
              className={cn(
                'inline-block w-1.5 h-1.5 rounded-full',
                trend.isPositive ? 'bg-mint-dark' : 'bg-coral-dark'
              )}
            />
            <span>{trend.text}</span>
          </div>
        )}
      </div>
    </Card>
  );
};
