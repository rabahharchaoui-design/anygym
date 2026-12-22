// PLAN POL2 (the owner's request of Dec 18, pass 2): button to progress, the one copy. Inside any
// action button, the label gives way to an inline bar in the same box while real work runs (the label
// keeps its room, so nothing changes size or moves), and comes back when it ends. The bar only shows
// once the work has outlasted a short beat (ui/busyGate). Indeterminate: the app never knows how far
// a save is, so it never shows a percentage. The button itself says aria-busy (its caller, or Button's
// `busy`); the bar is decoration, so the button's name stays its words.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { busyGate, type BusyGate } from './busyGate';
import styles from './BusyLabel.module.css';

type Props = { busy: boolean | undefined; children: ReactNode };

export function BusyLabel({ busy = false, children }: Props) {
  const [shown, setShown] = useState(false);
  const gate = useRef<BusyGate | null>(null);
  useEffect(() => {
    const g = busyGate(setShown);
    gate.current = g;
    return () => g.dispose();
  }, []);
  useEffect(() => gate.current?.update(busy), [busy]);
  return (
    <span className={styles.box} data-busy-shown={shown || undefined}>
      <span className={styles.label}>{children}</span>
      {shown && (
        <span className={styles.bar} aria-hidden="true" data-busy-bar>
          <span className={styles.sweep} />
        </span>
      )}
    </span>
  );
}
