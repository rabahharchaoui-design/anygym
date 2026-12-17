import { useEffect, useState, type RefObject } from 'react';

/**
 * Whether the element is on screen (or within `margin` of it). Moving previews use it so only the
 * ones you can see animate (PLAN 3.5h). Without IntersectionObserver: always true. `rootOf` picks the
 * scroller the margin is measured in (PLAN HT1: the exercise view's own scroll area), else the screen.
 */
export function useInView(ref: RefObject<Element | null>, enabled = true, margin = '64px', rootOf?: (el: Element) => Element | null): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver((entries) => setInView(entries.some((e) => e.isIntersecting)), { rootMargin: margin, root: rootOf?.(el) ?? null });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, enabled, margin]);
  return inView;
}
