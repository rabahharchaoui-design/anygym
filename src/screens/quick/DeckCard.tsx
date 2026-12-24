import type { QuickItem } from '../../lib/quick';
import { setsText } from '../../lib/plans';
import { demoFor } from '../../data/exerciseInfo';
import { ExerciseFace } from '../../components/deck/ExerciseFace';
import { XIcon } from '../../ui/icons';

// One Quick deck card's face (PLAN 3.5a; 3.5f: the shared calm face): the moving demo, then the name,
// sets x reps and one curated why line. The shared deck (components/deck) owns the drag and the flight.
// PLAN Q4: an up drag (Remove) fades in its own cue.

const REMOVE_CUE = { remove: <XIcon width={24} height={24} strokeWidth={2.6} /> };

/** "3 sets × 8 to 12 reps each side": the one target formatter (lib/plans setsText), as in the plan viewer. */
export const itemLine = (it: QuickItem): string =>
  setsText({ sets: it.sets, ...(it.reps !== undefined ? { reps: it.reps } : {}), ...(it.seconds !== undefined ? { seconds: it.seconds } : {}) }, true, false, it.eachSide === true);

export function Card({ item, position, of, under, onInfo }: { item: QuickItem; position: number; of: number; under?: boolean; onInfo?: () => void }) {
  return <ExerciseFace demo={demoFor(item.id)} name={item.name} sets={itemLine(item)} why={item.why} position={`${position} of ${of}`} {...(item.fact ? { fact: item.fact } : {})} {...(under ? { under } : {})} {...(onInfo ? { onInfo } : {})} cues={REMOVE_CUE} />;
}
