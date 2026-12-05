import { demoFor } from '../../../data/exerciseInfo';
import type { QuickItem } from '../../../lib/quick';
import { ExerciseFace } from '../../../components/deck/ExerciseFace';
import { PlusIcon, XIcon } from '../../../ui/icons';
import { itemLine } from '../DeckCard';

// PLAN Q8: one card of the swipe builder: the shared exercise face (demo, name, sets x reps from the
// generator's prescription, one curated line). A suggestion shows Up next's reason line instead of the
// card's own why. No sure demo: the face's honest words, as on every deck.

const CUES = { keep: <PlusIcon width={26} height={26} strokeWidth={3} />, swap: <XIcon width={24} height={24} strokeWidth={2.6} /> };

export function BuilderCard({ item, reason }: { item: QuickItem; reason?: string }) {
  return <ExerciseFace demo={demoFor(item.id)} name={item.name} sets={itemLine(item)} why={reason ?? item.why} cues={CUES} {...(!reason && item.fact ? { fact: item.fact } : {})} />;
}
