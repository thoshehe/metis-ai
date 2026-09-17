import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/utils';

export interface ProgressBarProps {
  progress: number; // 0 to 100
  color?: 'accent' | 'emerald' | 'amber' | 'indigo' | 'slate';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  label?: string;
  className?: string;
}

const sizeMap = {
  xs: 'h-1',
  sm: 'h-1.5',
  md: 'h-2.5',
  lg: 'h-3.5',
};

export const ProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  color = 'accent',
  size = 'md',
  showLabel = false,
  label = 'Progress',
  className,
}) => {
  const clampedProgress = Math.min(Math.max(progress, 0), 100);

  const getBarColor = () => {
    switch (color) {
      case 'emerald':
        return 'bg-emerald-500';
      case 'amber':
        return 'bg-amber-500';
      case 'indigo':
        return 'bg-indigo-500';
      case 'slate':
        return 'bg-slate-500';
      case 'accent':
      default:
        return 'bg-[var(--accent)] shadow-accent-sm';
    }
  };

  return (
    <div className={cn('w-full', className)}>
      <div className={cn('w-full rounded-full overflow-hidden backdrop-blur-xs bg-[var(--border-strong)]', sizeMap[size])}>
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${clampedProgress}%` }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className={cn('h-full rounded-full', getBarColor())}
        />
      </div>
      {showLabel && (
        <div className="flex justify-between items-center mt-1.5 text-xs text-[var(--text-secondary)] font-medium">
          <span>{label}</span>
          <span className="font-semibold text-[var(--text-primary)]">{Math.round(clampedProgress)}%</span>
        </div>
      )}
    </div>
  );
};
