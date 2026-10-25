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
      text: 'text-[#82434A]',
      dot: 'bg-[#82434A]',
      bg: 'bg-[#F3ECE9] border-[#D4CDBD]',
    },
    goal: {
      text: 'text-[#87947A]',
      dot: 'bg-[#87947A]',
      bg: 'bg-[#EFF2ED] border-[#D4CDBD]',
    },
    study: {
      text: 'text-[#82434A]',
      dot: 'bg-[#82434A]',
      bg: 'bg-[#F3ECE9] border-[#D4CDBD]',
    },
    social: {
      text: 'text-[#A3636B]',
      dot: 'bg-[#A3636B]',
      bg: 'bg-[#F7EFEF] border-[#E5D5D5]',
    },
    health: {
      text: 'text-[#87947A]',
      dot: 'bg-[#87947A]',
      bg: 'bg-[#EFF2ED] border-[#D4CDBD]',
    },
    default: {
      text: 'text-[#321813]',
      dot: 'bg-[#9E9287]',
      bg: 'bg-[#F7F4EB] border-[#D4CDBD]',
    },
  };

  const current = categoryStyles[category] || categoryStyles.default;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md font-medium border text-xs select-none',
        current.bg,
        current.text,
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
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
