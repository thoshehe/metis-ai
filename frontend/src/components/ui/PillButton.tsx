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
      'bg-[var(--button-primary-bg)] text-[var(--button-primary-text)] font-semibold shadow-accent-sm hover:brightness-110 active:brightness-90 accent-glow-sm',
    glass:
      'bg-[var(--surface-glass)] backdrop-blur-md border border-[var(--border)] text-[var(--text-primary)] font-medium shadow-sm hover:bg-[var(--surface-glass-hover)] hover:border-[var(--border-accent)] active:opacity-80',
    secondary:
      'bg-[var(--button-secondary-bg)] border border-[var(--border)] text-[var(--button-secondary-text)] font-medium hover:bg-[var(--surface-glass-hover)] active:opacity-75 shadow-sm',
    'accent-soft':
      'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold border border-[var(--border-accent)] hover:brightness-110 active:brightness-95',
    outline:
      'bg-transparent border border-[var(--border-strong)] text-[var(--text-primary)] font-medium hover:bg-[var(--surface-glass)] active:opacity-75',
    ghost:
      'bg-transparent text-[var(--text-secondary)] font-medium hover:bg-[var(--surface-glass)] hover:text-[var(--text-primary)] active:opacity-75',
    danger:
      'bg-rose-500/15 text-rose-500 font-semibold border border-rose-500/30 hover:bg-rose-500/25 active:bg-rose-500/30',
  };

  const sizeStyles: Record<ButtonSize, string> = {
    xs: 'px-2.5 py-1 text-xs tracking-tight rounded-xl',
    sm: 'px-3.5 py-1.5 text-xs font-medium rounded-2xl',
    md: 'px-5 py-2.5 text-sm font-medium rounded-2xl',
    lg: 'px-6 py-3 text-base font-semibold rounded-3xl',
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
