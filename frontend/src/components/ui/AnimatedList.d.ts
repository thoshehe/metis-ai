import React from 'react';

export interface AnimatedListProps {
  items?: (string | React.ReactNode)[];
  onItemSelect?: (item: any, index: number) => void;
  showGradients?: boolean;
  enableArrowNavigation?: boolean;
  className?: string;
  itemClassName?: string;
  displayScrollbar?: boolean;
  initialSelectedIndex?: number;
}

declare const AnimatedList: React.FC<AnimatedListProps>;
export default AnimatedList;
