// "Log set" as big words over the ice blue line (Monolith board 02, PLAN M17): the same one tap as the
// next row's ✓. A ✓ that cannot log yet says why (the view's own reason), never logs without a weight.
import { useRef, useSyncExternalStore, type MouseEvent } from 'react';
import { Hint } from '../../components/hint/Hint';
import { hints } from '../../lib/hints';
import { Button } from '../../ui/Button';
import { sameSpot, type Tap } from '../../lib/warmUpFold';
import type { PendingRow } from '../../lib/setTable';
import styles from './ExerciseView.module.css';

type Props = {
  row: PendingRow;
  blocked: boolean;
  onLog: (row: PendingRow) => void;
  onBlocked: (row: PendingRow) => void;
  /** The one time swipe tip ("swipe a set to delete it"), shown here over Log set while it is due. */
  swipeTip?: boolean;
};

export function LogSetButton({ row, blocked, onLog, onBlocked, swipeTip = false }: Props) {
  const swipeActive = useSyncExternalStore(hints.subscribe, hints.active, () => null) === 'swipeSet';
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
      {swipeTip && (
        <div className={`${styles.tipSlot} ${swipeActive ? styles.tipSlotReserved : ''}`}>
          <Hint id="swipeSet" className={styles.swipeHint} point="down" compact plain />
        </div>
      )}
      <Button variant="primary" block onClick={onClick} data-testid="log-set" aria-disabled={blocked || undefined}>
        Log set
      </Button>
    </div>
  );
}
