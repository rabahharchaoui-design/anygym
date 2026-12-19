import { useLayoutEffect, useRef, useState } from 'react';
import { observeSizeNextFrame } from '../../ui/observeSize';

/**
 * Grok feel audit Dec 18: the exercise view's top line ("Exercise 1 of 6", How to, the rest clock, the
 * ⋯) is one 48 pt row. On the narrowest phones at the largest text the label, squeezed beside the
 * others, wrapped past the row and the name covered it. `short` is true when the full label would be
 * taller than the row (`maxPx`): the label then drops the word "Exercise" on screen ("1 of 6"; screen
 * readers keep the full words). The full label is tried again whenever the label's box changes (a
 * rest ends, the text size changes), measured with the word shown, in the same frame, so nothing flickers.
 */
export function useLabelFits<T extends HTMLElement>(maxPx: number, text: string) {
  const ref = useRef<T>(null);
  const [short, setShort] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => {
      const was = el.dataset.short;
      delete el.dataset.short;
      const tooTall = el.scrollHeight > maxPx + 0.5;
      if (was !== undefined) el.dataset.short = was;
      setShort(tooTall);
    };
    check();
    return observeSizeNextFrame(el, check);
  }, [maxPx, text]);
  return { ref, short };
}
