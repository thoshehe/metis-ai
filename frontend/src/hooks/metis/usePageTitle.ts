import { useEffect } from 'react';

/**
 * Sets the browser document title adhering to the brand format:
 * "<Page> · Metis"
 * Restores previous title on cleanup.
 */
export function usePageTitle(title: string) {
  useEffect(() => {
    const previousTitle = document.title;
    if (title) {
      document.title = `${title} · Metis`;
    }
    return () => {
      document.title = previousTitle;
    };
  }, [title]);
}

