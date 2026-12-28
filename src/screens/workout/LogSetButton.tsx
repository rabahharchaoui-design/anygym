// "Log set" as big words over the ice blue line (Monolith board 02, PLAN M17): the same one tap as the
// next row's ✓. A ✓ that cannot log yet says why (the view's own reason), never logs without a weight.
import { useLayoutEffect, useRef, useSyncExternalStore, type MouseEvent } from 'react';
import { Hint } from '../../components/hint/Hint';
import { hints } from '../../lib/hints';
import { Button } from '../../ui/Button';
import { useRoomThroughTap } from '../../hooks/useRoomThroughTap';
import { useSameSpotTap } from '../../hooks/useSameSpotTap';
import type { PendingRow } from '../../lib/setTable';
import { UnsavedNotice } from './UnsavedNotice';
import styles from './ExerciseView.module.css';

type Props = {
  row: PendingRow;
  blocked: boolean;
  onLog: (row: PendingRow) => void;
  onBlocked: (row: PendingRow) => void;
  /** This row's Log was tapped and is not saved: trying it again is not the advice. */
  submitted?: boolean;
  /** The one time swipe tip ("swipe a set to delete it"), shown here over Log set while it is due. */
  swipeTip?: boolean;
};

/** Which Log set block last set the workout screen's --log-dock. */
const dockOwner = new WeakMap<HTMLElement, HTMLElement>();

export function LogSetButton({ row, blocked, onLog, onBlocked, submitted = false, swipeTip = false }: Props) {
  const swipeActive = useSyncExternalStore(hints.subscribe, hints.active, () => null) === 'swipeSet';
  // Its room goes once the tap that dismissed it is over: the page never moves under that finger.
  const swipeRoom = useRoomThroughTap(swipeActive);
  // A double tap is one set: the second tap at the same spot never logs the row that moved up under it.
  const repeat = useSameSpotTap();
  // PLAN M17d: the block's real height is the page's bottom room (--dock-h on the view's scroller), so
  // the last thing on the page always scrolls clear of it; it changes with the swipe tip and text size.
  const dock = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = dock.current;
    const main = el?.closest('main');
    if (!el || !main) return;
    // The same height on the workout screen (--log-dock): its toast rests above the block (round 5, 4).
    // Two views can overlap in a screen change: only the block that set it last clears it.
    const host = el.closest<HTMLElement>('[data-workout-screen]');
    const set = () => {
      const h = `${Math.ceil(el.offsetHeight)}px`;
      main.style.setProperty('--dock-h', h);
      if (host && host.style.getPropertyValue('--log-dock') !== h) host.style.setProperty('--log-dock', h);
      if (host) dockOwner.set(host, el);
    };
    set();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(set);
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      main.style.removeProperty('--dock-h');
      if (host && dockOwner.get(host) === el) {
        host.style.removeProperty('--log-dock');
        dockOwner.delete(host);
      }
    };
  }, []);
  const onClick = (e: MouseEvent) => {
    if (repeat(e)) return;
    if (blocked) onBlocked(row);
    else onLog(row);
  };
  return (
    <div className={styles.logSet} data-log-dock ref={dock}>
      <UnsavedNotice at="log" tryLog={!blocked && !submitted} />
      {swipeTip && (
        <div className={`${styles.tipSlot} ${swipeRoom ? styles.tipSlotReserved : ''}`}>
          <Hint id="swipeSet" className={styles.swipeHint} point="down" compact plain />
        </div>
      )}
      <Button variant="primary" block onClick={onClick} data-commit data-testid="log-set" aria-disabled={blocked || undefined}>
        Log set
      </Button>
    </div>
  );
}
