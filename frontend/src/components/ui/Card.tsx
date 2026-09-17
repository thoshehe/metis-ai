import React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import { cn } from '../../lib/utils';

export type CardVariant = 
  | 'glass' 
  | 'work' 
  | 'goal' 
  | 'study' 
  | 'social' 
  | 'primary' 
  | 'interactive' 
  | 'elevated';

export interface CardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  variant?: CardVariant;
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  variant = 'glass',
  children,
  className,
  interactive = false,
  ...props
}) => {
  const variantStyles: Record<CardVariant, string> = {
    glass: 'bg-white/[0.06] backdrop-blur-xl border border-white/10 shadow-glass text-white',
    interactive: 'bg-white/[0.06] backdrop-blur-xl border border-white/10 shadow-glass text-white hover:bg-white/[0.09] hover:border-white/20 cursor-pointer',
    elevated: 'bg-[#1C1330]/85 backdrop-blur-2xl border border-white/15 shadow-glass-elevated text-white',
    
    // 2x2 Gradient Card Variants with Ambient Colored Glows
    work: 'bg-gradient-to-br from-[#FFB648]/15 via-white/[0.05] to-[#FF8A3D]/20 border border-[#FFB648]/30 shadow-card-work text-white hover:border-[#FFB648]/50',
    goal: 'bg-gradient-to-br from-[#7FF0D0]/15 via-white/[0.05] to-[#4ED8B8]/20 border border-[#7FF0D0]/30 shadow-card-goal text-white hover:border-[#7FF0D0]/50',
    study: 'bg-gradient-to-br from-[#6C5CE7]/20 via-white/[0.05] to-[#8B7CF6]/25 border border-[#8B7CF6]/35 shadow-card-study text-white hover:border-[#8B7CF6]/55',
    social: 'bg-gradient-to-br from-[#FFC2E2]/15 via-white/[0.05] to-[#F79CC9]/20 border border-[#FFC2E2]/30 shadow-card-social text-white hover:border-[#FFC2E2]/50',
    primary: 'bg-gradient-to-br from-[#6C5CE7]/25 via-white/[0.06] to-[#8B7CF6]/30 border border-[#8B7CF6]/40 shadow-glow-primary text-white',
  };

  const isGradient = ['work', 'goal', 'study', 'social', 'primary'].includes(variant);

  return (
    <motion.div
      whileHover={
        interactive || isGradient
          ? { y: -3, transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] } }
          : undefined
      }
      whileTap={
        interactive || isGradient
          ? { scale: 0.98, transition: { duration: 0.12 } }
          : undefined
      }
      className={cn(
        'rounded-[20px] p-5 sm:p-6 transition-all duration-300 relative overflow-hidden',
        variantStyles[variant] || variantStyles.glass,
        className
      )}
      {...props}
    >
      {children}
    </motion.div>
  );
};
