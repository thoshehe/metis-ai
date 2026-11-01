import React from 'react';
import { cn } from '../../../lib/utils';

export interface HatchProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
}

/**
 * Shared Hatch React component using .metis-hatch CSS utility.
 * Geometry: 45deg, 1.5px black line, 6px period, transparent background.
 */
export const Hatch = React.forwardRef<HTMLDivElement, HatchProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn('metis-hatch', className)}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Hatch.displayName = 'Hatch';

export interface HatchPatternProps extends React.SVGProps<SVGPatternElement> {
  id?: string;
  strokeColor?: string;
  strokeWidth?: number;
  period?: number;
}

/**
 * Shared SVG <pattern> component for Recharts and custom SVG charts.
 * Adheres strictly to DESIGN.md Section 1 line 24 & Section 6.
 */
export const HatchPattern: React.FC<HatchPatternProps> = ({
  id = 'metis-hatch-pattern',
  strokeColor = 'currentColor',
  strokeWidth = 1.5,
  period = 6,
  ...props
}) => {
  return (
    <pattern
      id={id}
      width={period}
      height={period}
      patternTransform="rotate(45)"
      patternUnits="userSpaceOnUse"
      {...props}
    >
      <line
        x1="0"
        y1="0"
        x2="0"
        y2={period}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
      />
    </pattern>
  );
};
