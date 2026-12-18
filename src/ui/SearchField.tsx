// PLAN POL2 (the owner's request of Dec 18, pass 2): search expand, the one search field of the
// exercise pickers (Add exercise, which Quick's "Search the list" opens too, and the import's Pick
// the exercise). Closed: only the search icon. A tap anywhere on its row lands in the real input in
// that same tap (iOS opens the keyboard only inside the tap's own event), and the field's box unrolls
// out of the icon: scaleX from the icon's side, then the words fade in. Transform and opacity only, the
// row always the same height, so nothing under it moves. Leaving it empty rolls it back up.
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { observeSizeNextFrame } from './observeSize';
import styles from './SearchField.module.css';

type Props = {
  value: string;
  onChange: (v: string) => void;
  label: string;
  placeholder?: string;
  testId?: string;
};

export function SearchField({ value, onChange, label, placeholder = label, testId }: Props) {
  const [focused, setFocused] = useState(false);
  const [fold, setFold] = useState(0.15);
  const rowRef = useRef<HTMLDivElement>(null);
  const open = focused || value !== '';
  // Closed, the box is as wide as the icon's square: its share of the row's width.
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const measure = () => row.offsetWidth > 0 && setFold(row.offsetHeight / row.offsetWidth);
    measure();
    return observeSizeNextFrame(row, measure);
  }, []);
  return (
    <div ref={rowRef} className={styles.row} data-open={open || undefined} data-search-row style={{ '--fold': fold } as CSSProperties}>
      <span className={styles.frame} aria-hidden="true" data-search-frame />
      <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="6" />
        <path d="M15 15l5 5" />
      </svg>
      <input
        type="search"
        className={styles.input}
        placeholder={placeholder}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        data-testid={testId}
      />
    </div>
  );
}
