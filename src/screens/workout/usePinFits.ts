import { useLayoutEffect, useRef, useState } from 'react';

/**
 * PLAN M17: the exercise name stays pinned at the top while the page scrolls, but only while it is at
 * most two lines: a longer name (the largest text on a small phone) would leave no room for the set
 * lines between it and the pinned Log set, so it scrolls away with the page instead.
 */
export function usePinFits<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [fits, setFits] = useState(true);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const check = () => {
      const line = parseFloat(getComputedStyle(el).fontSize) || 1;
      setFits(el.offsetHeight <= line * 2.4);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, fits };
}
