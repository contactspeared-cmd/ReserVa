import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Starts each new page at the top. Without this the browser keeps the old
 * scroll position, so a page can open halfway down and jump as it loads.
 * Only the path counts: switching tabs (?tab=...) keeps your place.
 */
export const ScrollToTop = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
};
