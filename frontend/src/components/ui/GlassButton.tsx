import React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

export type GlassButtonVariant = 'primary' | 'secondary' | 'accent' | 'circle-arrow' | 'circle-icon' | 'progress-cta';

export interface GlassButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: GlassButtonVariant;
  children?: React.ReactNode;
  icon?: React.ReactNode;
  progress?: number; // 0 to 100 for progress-cta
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

  // Variant: Circular CTA wrapped in a thin partial-ring progress indicator (for Onboarding CTA)
  if (variant === 'progress-cta') {
    const strokeWidth = 3;
    const radius = 32;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (progress / 100) * circumference;

    return (
      <motion.button
        whileHover={!isDisabled ? { scale: 1.06 } : undefined}
        whileTap={!isDisabled ? { scale: 0.94 } : undefined}
        disabled={isDisabled}
        className={cn(
          'relative inline-flex items-center justify-center w-20 h-20 rounded-full focus:outline-none select-none group',
          isDisabled && 'opacity-70 cursor-not-allowed',
          className
        )}
        {...props}
      >
        {/* SVG Progress Ring */}
        <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 80 80">
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke="rgba(255, 255, 255, 0.15)"
            strokeWidth={strokeWidth}
          />
          <motion.circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke="#8B7CF6"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          />
        </svg>

        {/* White Solid Center Circle with Dark Arrow or Spinner */}
        <div className="w-14 h-14 rounded-full bg-white text-[#0F0A17] flex items-center justify-center shadow-lg shadow-black/40 group-hover:bg-[#F4F2FF] transition-colors">
          {loading ? (
            <Loader2 className="w-6 h-6 animate-spin text-[#6C5CE7]" />
          ) : (
            <ArrowRight className="w-6 h-6 stroke-[2.5] group-hover:translate-x-0.5 transition-transform" />
          )}
        </div>
      </motion.button>
    );
  }

  // Variant: White circular arrow-out icon (for 2x2 cards top-right)
  if (variant === 'circle-arrow') {
    return (
      <motion.button
        whileHover={{ scale: 1.1, backgroundColor: 'rgba(255,255,255,1)' }}
        whileTap={{ scale: 0.92 }}
        disabled={isDisabled}
        className={cn(
          'w-9 h-9 rounded-full bg-white/90 text-[#0F0A17] flex items-center justify-center shadow-md transition-all duration-200 hover:text-black',
          isDisabled && 'opacity-70 cursor-not-allowed',
          className
        )}
        {...props}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin text-[#0F0A17]" />
        ) : (
          <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
        )}
      </motion.button>
    );
  }

  // Variant: Circular Glass Icon Button
  if (variant === 'circle-icon') {
    return (
      <motion.button
        whileHover={{ scale: 1.06, backgroundColor: 'rgba(255,255,255,0.14)' }}
        whileTap={{ scale: 0.94 }}
        disabled={isDisabled}
        className={cn(
          'w-10 h-10 rounded-full bg-white/06 backdrop-blur-xl border border-white/10 text-white flex items-center justify-center transition-all duration-200',
          isDisabled && 'opacity-70 cursor-not-allowed',
          className
        )}
        {...props}
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : (icon || children)}
      </motion.button>
    );
  }

  const baseStyles = 'inline-flex items-center justify-center font-semibold rounded-full transition-all duration-200 select-none focus:outline-none whitespace-nowrap max-w-full';

  const sizeStyles = {
    sm: 'px-3.5 py-1.5 text-xs gap-1.5',
    md: 'px-5 py-2.5 text-sm gap-2',
    lg: 'px-7 py-3.5 text-base gap-2.5',
    icon: 'p-2.5',
  };

  const variantStyles = {
    primary: 'bg-white text-[#0F0A17] hover:bg-[#F4F2FF] shadow-lg shadow-black/20 font-bold',
    secondary: 'bg-white/06 backdrop-blur-xl border border-white/10 text-white hover:bg-white/12 hover:border-white/20',
    accent: 'bg-gradient-to-r from-[#6C5CE7] to-[#8B7CF6] text-white shadow-lg shadow-[#6C5CE7]/30 hover:brightness-110 font-bold',
  };

  return (
    <motion.button
      whileHover={!isDisabled ? { y: -1, scale: 1.02 } : undefined}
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
