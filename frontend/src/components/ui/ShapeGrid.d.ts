import React from 'react';

export interface ShapeGridProps {
  direction?: 'diagonal' | 'up' | 'right' | 'down' | 'left' | string;
  speed?: number;
  borderColor?: string;
  squareSize?: number;
  hoverFillColor?: string;
  shape?: 'square' | 'hexagon' | 'circle' | 'triangle' | string;
  hoverTrailAmount?: number;
  className?: string;
}

declare const ShapeGrid: React.FC<ShapeGridProps>;
export default ShapeGrid;
