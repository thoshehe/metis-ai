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
        <span className="text-xs font-bold text-[#75685D] uppercase tracking-wider font-display">{label}</span>
        {icon && <div className="text-[#82434A]">{icon}</div>}
      </div>
      <div>
        <div className="flex items-baseline gap-1.5 flex-wrap">
          <span className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-[#321813]">{value}</span>
          {subValue && <span className="text-xs font-medium text-[#75685D]">{subValue}</span>}
        </div>
        {trend && (
          <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[#75685D]">
            <span
              className={cn(
                'inline-block w-1.5 h-1.5 rounded-full',
                trend.isPositive ? 'bg-[#87947A]' : 'bg-[#A8424B]'
              )}
            />
            <span>{trend.text}</span>
          </div>
        )}
      </div>
    </Card>
  );
};
