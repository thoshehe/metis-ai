import React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import { cn } from '../../lib/utils';

export type ButtonVariant = 'primary' | 'glass' | 'secondary' | 'accent-soft' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

export interface PillButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: React.ReactNode;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  className?: string;
  disabled?: boolean;
}

export const PillButton: React.FC<PillButtonProps> = ({
  variant = 'primary',
  size = 'md',
  children,
  icon,
  iconPosition = 'left',
  className,
  disabled,
  ...props
}) => {
  const variantStyles: Record<ButtonVariant, string> = {
    primary:
      'bg-[var(--button-primary-bg)] text-[var(--button-primary-text)] font-semibold shadow-xs hover:bg-[#6E383E] active:brightness-95',
    glass:
      'bg-[#F7F4EB] border border-[#D4CDBD] text-[#321813] font-medium shadow-xs hover:bg-[#EFEBE0] hover:border-[#82434A] active:opacity-80',
    secondary:
      'bg-[#F7F4EB] border border-[#D4CDBD] text-[#321813] font-medium hover:bg-[#EFEBE0] active:opacity-75 shadow-xs',
    'accent-soft':
      'bg-[#F3ECE9] text-[#82434A] font-semibold border border-[#D4CDBD] hover:bg-[#EBE0DC] active:brightness-95',
    outline:
      'bg-transparent border border-[#D4CDBD] text-[#321813] font-medium hover:bg-[#EFEBE0] active:opacity-75',
    ghost:
      'bg-transparent text-[#75685D] font-medium hover:bg-[#EFEBE0] hover:text-[#321813] active:opacity-75',
    danger:
      'bg-rose-500/10 text-rose-700 font-semibold border border-rose-300 hover:bg-rose-500/20 active:bg-rose-500/25',
  };

  const sizeStyles: Record<ButtonSize, string> = {
    xs: 'px-2.5 py-1 text-xs tracking-tight rounded-md',
    sm: 'px-3 py-1.5 text-xs font-medium rounded-lg',
    md: 'px-4 py-2 text-sm font-medium rounded-lg',
    lg: 'px-5 py-2.5 text-base font-semibold rounded-lg',
  };

  return (
    <motion.button
      whileHover={!disabled ? { scale: 1.02, transition: { duration: 0.15 } } : undefined}
      whileTap={!disabled ? { scale: 0.97 } : undefined}
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 disabled:opacity-40 disabled:pointer-events-none select-none cursor-pointer whitespace-nowrap max-w-full',
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      {...props}
    >
      {icon && iconPosition === 'left' && <span className="mr-2 inline-flex items-center text-current shrink-0">{icon}</span>}
      <span className="inline-flex items-center min-w-0">{children}</span>
      {icon && iconPosition === 'right' && <span className="ml-2 inline-flex items-center text-current shrink-0">{icon}</span>}
    </motion.button>
  );
};
