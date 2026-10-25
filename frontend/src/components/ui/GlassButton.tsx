import React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

export type GlassButtonVariant = 'primary' | 'secondary' | 'accent' | 'circle-arrow' | 'circle-icon' | 'progress-cta';

export interface GlassButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: GlassButtonVariant;
  children?: React.ReactNode;
  icon?: React.ReactNode;
  progress?: number;
  size?: 'sm' | 'md' | 'lg' | 'icon';
  className?: string;
  disabled?: boolean;
  loading?: boolean;
}

export const GlassButton: React.FC<GlassButtonProps> = ({
  variant = 'primary',
  children,
  icon,
  progress = 0,
  size = 'md',
  className,
  disabled = false,
  loading = false,
  ...props
}) => {
  const isDisabled = disabled || loading;

  if (variant === 'progress-cta') {
    const strokeWidth = 3;
    const radius = 28;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (progress / 100) * circumference;

    return (
      <motion.button
        whileHover={!isDisabled ? { scale: 1.03 } : undefined}
        whileTap={!isDisabled ? { scale: 0.97 } : undefined}
        disabled={isDisabled}
        className={cn(
          'relative inline-flex items-center justify-center w-16 h-16 rounded-full focus:outline-none select-none group',
          isDisabled && 'opacity-60 cursor-not-allowed',
          className
        )}
        {...props}
      >
        <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 70 70">
          <circle
            cx="35"
            cy="35"
            r={radius}
            fill="none"
            stroke="#D4CDBD"
            strokeWidth={strokeWidth}
          />
          <motion.circle
            cx="35"
            cy="35"
            r={radius}
            fill="none"
            stroke="#82434A"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
          />
        </svg>

        <div className="w-12 h-12 rounded-full bg-[#82434A] text-white flex items-center justify-center shadow-xs group-hover:bg-[#6E383E] transition-colors">
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin text-white" />
          ) : (
            <ArrowRight className="w-5 h-5 stroke-[2.2] group-hover:translate-x-0.5 transition-transform" />
          )}
        </div>
      </motion.button>
    );
  }

  if (variant === 'circle-arrow') {
    return (
      <motion.button
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        disabled={isDisabled}
        className={cn(
          'w-8 h-8 rounded-lg bg-[#F3ECE9] text-[#82434A] flex items-center justify-center border border-[#D4CDBD] transition-colors hover:bg-[#EBE0DC] cursor-pointer',
          isDisabled && 'opacity-50 cursor-not-allowed',
          className
        )}
        {...props}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin text-[#82434A]" />
        ) : (
          <ArrowUpRight className="w-4 h-4 stroke-[2.2]" />
        )}
      </motion.button>
    );
  }

  if (variant === 'circle-icon') {
    return (
      <motion.button
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        disabled={isDisabled}
        className={cn(
          'w-8 h-8 rounded-lg bg-[#F7F4EB] border border-[#D4CDBD] text-[#75685D] hover:text-[#321813] hover:bg-[#EFEBE0] flex items-center justify-center transition-colors cursor-pointer shadow-xs',
          isDisabled && 'opacity-50 cursor-not-allowed',
          className
        )}
        {...props}
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin text-[#82434A]" /> : (icon || children)}
      </motion.button>
    );
  }

  const baseStyles = 'inline-flex items-center justify-center font-medium rounded-lg transition-all duration-150 select-none focus:outline-none whitespace-nowrap cursor-pointer';

  const sizeStyles = {
    sm: 'px-3 py-1.5 text-xs gap-1.5',
    md: 'px-4 py-2 text-sm gap-2',
    lg: 'px-5 py-2.5 text-sm gap-2',
    icon: 'p-2',
  };

  const variantStyles = {
    primary: 'bg-[#82434A] text-white hover:bg-[#6E383E] shadow-xs',
    secondary: 'bg-[#F7F4EB] border border-[#D4CDBD] text-[#321813] hover:bg-[#EFEBE0] shadow-xs',
    accent: 'bg-[#82434A] text-white hover:bg-[#6E383E] shadow-xs',
  };

  return (
    <motion.button
      whileHover={!isDisabled ? { scale: 1.01 } : undefined}
      whileTap={!isDisabled ? { scale: 0.98 } : undefined}
      disabled={isDisabled}
      className={cn(
        baseStyles,
        sizeStyles[size],
        variantStyles[variant as 'primary' | 'secondary' | 'accent'] || variantStyles.primary,
        isDisabled && 'opacity-50 cursor-not-allowed pointer-events-none',
        className
      )}
      {...props}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : null}
      {children}
      {!loading && icon && <span className="shrink-0 inline-flex items-center">{icon}</span>}
    </motion.button>
  );
};
