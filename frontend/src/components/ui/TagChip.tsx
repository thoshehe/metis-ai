import React from 'react';
import { cn } from '../../lib/utils';

export type TagCategory = 'work' | 'goal' | 'study' | 'social' | 'health' | 'default';

export interface TagChipProps {
  category?: TagCategory;
  label: string;
  icon?: React.ReactNode;
  className?: string;
  size?: 'sm' | 'md';
}

export const TagChip: React.FC<TagChipProps> = ({
  category = 'default',
  label,
  icon,
  className,
  size = 'sm',
}) => {
  const categoryStyles: Record<TagCategory, { text: string; dot: string; bg?: string }> = {
    work: {
      text: 'text-[#FFB648]',
      dot: 'bg-[#FFB648]',
      bg: 'bg-[#FFB648]/10 border-[#FFB648]/20',
    },
    goal: {
      text: 'text-[#7FF0D0]',
      dot: 'bg-[#7FF0D0]',
      bg: 'bg-[#7FF0D0]/10 border-[#7FF0D0]/20',
    },
    study: {
      text: 'text-[#8B7CF6]',
      dot: 'bg-[#8B7CF6]',
      bg: 'bg-[#8B7CF6]/10 border-[#8B7CF6]/20',
    },
    social: {
      text: 'text-[#FFC2E2]',
      dot: 'bg-[#FFC2E2]',
      bg: 'bg-[#FFC2E2]/10 border-[#FFC2E2]/20',
    },
    health: {
      text: 'text-[#7FF0D0]',
      dot: 'bg-[#7FF0D0]',
      bg: 'bg-[#7FF0D0]/10 border-[#7FF0D0]/20',
    },
    default: {
      text: 'text-white',
      dot: 'bg-white',
      bg: 'bg-white/10 border-white/15',
    },
  };

  const current = categoryStyles[category] || categoryStyles.default;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-medium backdrop-blur-md border tracking-wide select-none',
        current.bg,
        current.text,
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm',
        className
      )}
    >
      {icon ? (
        <span className="shrink-0">{icon}</span>
      ) : (
        <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', current.dot)} />
      )}
      <span>{label}</span>
    </span>
  );
};
