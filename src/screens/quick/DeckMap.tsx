import { useLayoutEffect, useMemo, useRef } from 'react';
import { MiniMusclePair } from '../../components/muscles/MuscleMap';
import { workoutMuscles } from '../../data/quick';
import type { QuickItem } from '../../lib/quick';
import { playFill } from './quickMoments';
import styles from './Quick.module.css';

// PLAN Q6: the deck's small muscle map, in the bar beside the title: the muscles of the workout the
// target built, from the catalog's sure muscles only (the builder's coverage map, data/quick.ts
// workoutMuscles). Not sure of any: no map, nothing fills. It fills ice blue once as the deck opens.

export function DeckMap({ items, reduced }: { items: readonly QuickItem[]; reduced: boolean }) {
  const ids = items.map((it) => it.id).join(' ');
  const data = useMemo(() => (ids ? workoutMuscles(ids.split(' ')) : null), [ids]);
  const ref = useRef<HTMLSpanElement>(null);
  const lit = data ? Object.keys(data.shading).sort().join(' ') : '';
  const shown = !!lit;
  // Once, as the deck opens (a later swap redraws the map in place).
  const filled = useRef(false);
  useLayoutEffect(() => {
    if (!shown || filled.current) return;
    filled.current = true;
    playFill(ref.current, reduced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);
  if (!shown) return null;
  return (
    <span ref={ref} className={styles.deckMap} data-testid="deck-map" data-lit={lit}>
      <MiniMusclePair data={data} />
    </span>
  );
}
