// "Log set" as big words over the ice blue line (Monolith board 02, PLAN M17): the same one tap as the
// next row's ✓. A ✓ that cannot log yet says why (the view's own reason), never logs without a weight.
import { useRef, type MouseEvent } from 'react';
import { Button } from '../../ui/Button';
import { sameSpot, type Tap } from '../../lib/warmUpFold';
import type { PendingRow } from '../../lib/setTable';
import styles from './ExerciseView.module.css';

type Props = {
  row: PendingRow;
  blocked: boolean;
  onLog: (row: PendingRow) => void;
  onBlocked: (row: PendingRow) => void;
};

export function LogSetButton({ row, blocked, onLog, onBlocked }: Props) {
  // A double tap is one set: the second tap at the same spot never logs the row that moved up under it.
  const lastTap = useRef<Tap | null>(null);
  const onClick = (e: MouseEvent) => {
    if (e.detail > 0) {
      const at = { x: e.clientX, y: e.clientY, t: performance.now() };
      if (sameSpot(lastTap.current, at)) return;
      lastTap.current = at;
    }
    if (blocked) onBlocked(row);
    else onLog(row);
  };
  return (
    <div className={styles.logSet} data-log-dock>
      <Button variant="primary" block onClick={onClick} data-testid="log-set" aria-disabled={blocked || undefined}>
        Log set
      </Button>
    </div>
  );
}
