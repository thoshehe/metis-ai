import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../../lib/utils';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'inverted-primary'
  | 'inverted-secondary';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon-sm' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled = false,
      leftIcon,
      rightIcon,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    // Base styles: font Geist, 8px radius (rounded-lg), no synthetic colors
    const baseStyles =
      'inline-flex items-center justify-center font-metis-sans font-medium select-none transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer';

    // Variant styles matching DESIGN.md Section 1 & Section 7.1
    const variantStyles: Record<ButtonVariant, string> = {
      primary:
        'bg-metis-black text-metis-white hover:bg-metis-text-secondary active:bg-metis-text metis-focus-ring',
      secondary:
        'bg-metis-white text-metis-text border border-metis-control-border hover:bg-metis-surface-subtle active:bg-metis-surface-subtle-hover metis-focus-ring',
      ghost:
        'bg-transparent text-metis-text-secondary hover:text-metis-text hover:bg-metis-surface-subtle active:bg-metis-surface-subtle-hover metis-focus-ring',
      'inverted-primary':
        'bg-metis-white text-metis-black hover:bg-metis-surface-subtle active:bg-metis-surface-subtle-hover metis-focus-ring-inverted',
      'inverted-secondary':
        'bg-transparent text-metis-white border border-metis-white hover:bg-white/10 active:bg-white/20 metis-focus-ring-inverted',
    };

    // Size styles (strict floor 12px / text-xs)
    const sizeStyles: Record<ButtonSize, string> = {
      sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
      md: 'h-10 px-4 text-sm rounded-lg gap-2',
      lg: 'h-11 px-5 text-base rounded-lg gap-2.5',
      'icon-sm': 'h-8 w-8 p-0 rounded-lg justify-center',
      icon: 'h-10 w-10 p-0 rounded-lg justify-center',
    };

    const isDisabled = disabled || isLoading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={isLoading || undefined}
        className={cn(baseStyles, variantStyles[variant], sizeStyles[size], className)}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none text-current flex-shrink-0" />
        ) : (
          leftIcon && <span className="flex-shrink-0">{leftIcon}</span>
        )}
        {children && <span>{children}</span>}
        {!isLoading && rightIcon && (
          <span className="flex-shrink-0">{rightIcon}</span>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';

