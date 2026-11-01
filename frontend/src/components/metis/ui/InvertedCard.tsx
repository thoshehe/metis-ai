import React from 'react';
import { cn } from '../../../lib/utils';

export interface InvertedCardProps extends React.HTMLAttributes<HTMLDivElement> {}

export const InvertedCard = React.forwardRef<HTMLDivElement, InvertedCardProps>(
  ({ className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'bg-metis-black text-metis-white border border-metis-black rounded-xl p-6 flex flex-col justify-between font-metis-sans relative overflow-hidden shadow-none',
          className
        )}
        {...props}
      />
    );
  }
);
InvertedCard.displayName = 'InvertedCard';

export interface InvertedCardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {}

export const InvertedCardHeader = React.forwardRef<HTMLDivElement, InvertedCardHeaderProps>(
  ({ className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn('flex flex-col gap-1.5 pb-2', className)}
        {...props}
      />
    );
  }
);
InvertedCardHeader.displayName = 'InvertedCardHeader';

export interface InvertedCardTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {
  as?: 'h2' | 'h3' | 'h4';
}

export const InvertedCardTitle = React.forwardRef<HTMLHeadingElement, InvertedCardTitleProps>(
  ({ className, as = 'h2', ...props }, ref) => {
    const Component = as;
    return (
      <Component
        ref={ref}
        className={cn(
          'text-lg font-semibold text-metis-white tracking-tight font-metis-sans',
          className
        )}
        {...props}
      />
    );
  }
);
InvertedCardTitle.displayName = 'InvertedCardTitle';

export interface InvertedCardDescriptionProps
  extends React.HTMLAttributes<HTMLParagraphElement> {}

export const InvertedCardDescription = React.forwardRef<
  HTMLParagraphElement,
  InvertedCardDescriptionProps
>(({ className, ...props }, ref) => {
  return (
    <p
      ref={ref}
      className={cn('text-sm text-metis-text-inverse-secondary font-metis-sans leading-normal', className)}
      {...props}
    />
  );
});
InvertedCardDescription.displayName = 'InvertedCardDescription';

export interface InvertedCardContentProps extends React.HTMLAttributes<HTMLDivElement> {}

export const InvertedCardContent = React.forwardRef<
  HTMLDivElement,
  InvertedCardContentProps
>(({ className, ...props }, ref) => {
  return (
    <div
      ref={ref}
      className={cn('py-2 text-sm text-metis-page font-metis-sans', className)}
      {...props}
    />
  );
});
InvertedCardContent.displayName = 'InvertedCardContent';

export interface InvertedCardDividerProps extends React.HTMLAttributes<HTMLHRElement> {}

export const InvertedCardDivider = React.forwardRef<
  HTMLHRElement,
  InvertedCardDividerProps
>(({ className, ...props }, ref) => {
  return (
    <hr
      ref={ref}
      className={cn('border-0 border-t border-metis-border-inverse my-4 w-full', className)}
      {...props}
    />
  );
});
InvertedCardDivider.displayName = 'InvertedCardDivider';

export interface InvertedCardFooterProps extends React.HTMLAttributes<HTMLDivElement> {}

export const InvertedCardFooter = React.forwardRef<
  HTMLDivElement,
  InvertedCardFooterProps
>(({ className, ...props }, ref) => {
  return (
    <div
      ref={ref}
      className={cn('pt-2 flex items-center justify-between gap-3', className)}
      {...props}
    />
  );
});
InvertedCardFooter.displayName = 'InvertedCardFooter';

