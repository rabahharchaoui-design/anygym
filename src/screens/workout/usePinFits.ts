import { useLayoutEffect, useRef, useState } from 'react';

/**
 * PLAN M17: the exercise name stays pinned at the top while the page scrolls, but only while it is at
 * most two lines (one on the 320 floor): a longer name (the largest text on a small phone) would leave no room for the set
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
      // Two lines at most; on the narrowest screens (the 320 floor) one line only, so the weight, the
      // current line and Log set keep their room there at the largest text.
      const lines = window.innerWidth < 340 ? 1.4 : 2.4;
      setFits(el.offsetHeight <= line * lines);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, fits };
}
