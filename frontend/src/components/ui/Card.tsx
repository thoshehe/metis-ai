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
    glass: 'bg-[#F7F4EB] border border-[#D4CDBD] shadow-card text-[#321813]',
    interactive: 'bg-[#F7F4EB] border border-[#D4CDBD] shadow-card text-[#321813] hover:border-[#82434A] hover:bg-[#EFEBE0] cursor-pointer',
    elevated: 'bg-[#F7F4EB] border border-[#D4CDBD] shadow-glass-elevated text-[#321813]',
    
    // Category Accent Cards
    work: 'bg-[#F7F4EB] border-l-4 border-l-[#82434A] border-y border-r border-[#D4CDBD] shadow-card text-[#321813]',
    goal: 'bg-[#F7F4EB] border-l-4 border-l-[#87947A] border-y border-r border-[#D4CDBD] shadow-card text-[#321813]',
    study: 'bg-[#F7F4EB] border-l-4 border-l-[#82434A] border-y border-r border-[#D4CDBD] shadow-card text-[#321813]',
    social: 'bg-[#F7F4EB] border-l-4 border-l-[#A3636B] border-y border-r border-[#D4CDBD] shadow-card text-[#321813]',
    primary: 'bg-[#321813] border border-[#321813] shadow-card text-[#F7F4EB]',
  };

  const isInteractive = interactive || variant === 'interactive';

  return (
    <motion.div
      whileHover={
        isInteractive
          ? { y: -1, transition: { duration: 0.15, ease: 'easeOut' } }
          : undefined
      }
      whileTap={
        isInteractive
          ? { scale: 0.99, transition: { duration: 0.1 } }
          : undefined
      }
      className={cn(
        'rounded-xl p-4 sm:p-5 transition-colors duration-150 relative overflow-hidden',
        variantStyles[variant] || variantStyles.glass,
        className
      )}
      {...props}
    >
      {children}
    </motion.div>
  );
};
