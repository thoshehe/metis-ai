import React from 'react';
import { cn } from '../../lib/utils';

export type ChipVariant = 'accent' | 'neutral' | 'success' | 'warning' | 'danger' | 'ai' | 'purple';

export interface ChipProps {
  variant?: ChipVariant;
  children: React.ReactNode;
  icon?: React.ReactNode;
  selected?: boolean;
  onClick?: () => void;
  className?: string;
  size?: 'xs' | 'sm' | 'md';
}

const variantStyles: Record<ChipVariant, { base: string; selected: string }> = {
  accent: {
    base: 'bg-[#12CDE6]/10 text-[#0891B2] border border-[#12CDE6]/25 hover:bg-[#12CDE6]/15',
    selected: 'bg-[#12CDE6] text-slate-950 font-semibold border-transparent shadow-accent-sm',
  },
  neutral: {
    base: 'bg-slate-100/80 text-slate-700 border border-slate-200/80 hover:bg-slate-200/60',
    selected: 'bg-slate-900 text-white font-semibold border-transparent shadow-sm',
  },
  success: {
    base: 'bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 hover:bg-emerald-500/15',
    selected: 'bg-emerald-600 text-white font-semibold border-transparent shadow-sm',
  },
  warning: {
    base: 'bg-amber-500/10 text-amber-700 border border-amber-500/20 hover:bg-amber-500/15',
    selected: 'bg-amber-600 text-white font-semibold border-transparent shadow-sm',
  },
  danger: {
    base: 'bg-rose-500/10 text-rose-700 border border-rose-500/20 hover:bg-rose-500/15',
    selected: 'bg-rose-600 text-white font-semibold border-transparent shadow-sm',
  },
  ai: {
    base: 'bg-gradient-to-r from-[#12CDE6]/10 to-indigo-500/10 text-[#0E7490] border border-[#12CDE6]/30 hover:border-[#12CDE6]/50',
    selected: 'bg-gradient-to-r from-[#12CDE6] to-cyan-600 text-slate-950 font-semibold border-transparent shadow-accent-sm',
  },
  purple: {
    base: 'bg-purple-500/10 text-purple-700 border border-purple-500/20 hover:bg-purple-500/15',
    selected: 'bg-purple-600 text-white font-semibold border-transparent shadow-sm',
  },
};

export const Chip: React.FC<ChipProps> = ({
  variant = 'neutral',
  children,
  icon,
  selected = false,
  onClick,
  className,
  size = 'md',
}) => {
  const styles = variantStyles[variant];

  const sizeClasses = {
    xs: 'px-2 py-0.5 text-[11px] rounded-lg',
    sm: 'px-2.5 py-1 text-xs rounded-xl',
    md: 'px-3 py-1.5 text-xs sm:text-sm rounded-xl',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={cn(
        'inline-flex items-center gap-1.5 font-medium transition-all duration-150 select-none backdrop-blur-xs max-w-full min-w-0 shrink-0',
        sizeClasses[size],
        selected ? styles.selected : styles.base,
        onClick ? 'cursor-pointer active:scale-95' : 'cursor-default',
        className
      )}
    >
      {icon && <span className="inline-flex items-center text-current shrink-0">{icon}</span>}
      <span className="truncate whitespace-nowrap">{children}</span>
    </button>
  );
};
