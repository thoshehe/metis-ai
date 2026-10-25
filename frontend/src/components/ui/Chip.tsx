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
    base: 'bg-[#F3ECE9] text-[#82434A] border border-[#D4CDBD] hover:bg-[#EBE0DC]',
    selected: 'bg-[#82434A] text-white font-semibold border-transparent shadow-xs',
  },
  neutral: {
    base: 'bg-[#E9E5D6] text-[#75685D] border border-[#D4CDBD] hover:bg-[#E2DDD0]',
    selected: 'bg-[#321813] text-[#F7F4EB] font-semibold border-transparent shadow-xs',
  },
  success: {
    base: 'bg-[#87947A]/15 text-[#87947A] border border-[#87947A]/30 hover:bg-[#87947A]/20',
    selected: 'bg-[#87947A] text-white font-semibold border-transparent shadow-xs',
  },
  warning: {
    base: 'bg-[#C98A5B]/15 text-[#C98A5B] border border-[#C98A5B]/30 hover:bg-[#C98A5B]/20',
    selected: 'bg-[#C98A5B] text-white font-semibold border-transparent shadow-xs',
  },
  danger: {
    base: 'bg-[#A8424B]/15 text-[#A8424B] border border-[#A8424B]/30 hover:bg-[#A8424B]/20',
    selected: 'bg-[#A8424B] text-white font-semibold border-transparent shadow-xs',
  },
  ai: {
    base: 'bg-[#F3ECE9] text-[#82434A] border border-[#D4CDBD] hover:border-[#82434A]',
    selected: 'bg-[#82434A] text-white font-semibold border-transparent shadow-xs',
  },
  purple: {
    base: 'bg-[#F3ECE9] text-[#82434A] border border-[#D4CDBD] hover:bg-[#EBE0DC]',
    selected: 'bg-[#82434A] text-white font-semibold border-transparent shadow-xs',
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
