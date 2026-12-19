// The top of the exercise view (Monolith board 02, PLAN M17; SPEC 20.0 over the look of 20.2): a small
// "Exercise 1 of 6" label with the rest clock at the right, then the exercise name large. No photo band:
// the demo is one tap away, a tap on the name opens exercise info (board 03). The ⋯ is the mark alone.
import { useState } from 'react';
import { MoreIcon } from '../../ui/icons';
import { ExerciseInfo } from '../../components/exercise/ExerciseInfo';
import type { ExerciseInfo as Info } from '../../lib/exerciseInfo';
import type { WorkoutEntry } from '../../lib/planWorkout';
import type { Rest } from '../../lib/rest';
import { RestClock } from './RestClock';
import { scrollToHowTo } from './HowToSlot';
import { usePinFits } from './usePinFits';
import { useLabelFits } from './useLabelFits';
import { momentStyle } from '../../ui/momentClock';
import styles from './ExerciseHead.module.css';

/** The top line's one fixed height (var(--tap)). */
const ROW_PX = 48;

type Props = {
  name: string;
  /** PLAN 7.1: for exercise info's "History and records" row. */
  exerciseId?: string;
  /** PLAN M19e: the last set just landed: an ice underline sweeps across the name once (this moment's key). */
  justDone?: string | null;
  info: Info;
  note: string;
  targetText: string;
  entry: Pick<WorkoutEntry, 'kind' | 'pairSize' | 'pairIndex'> | undefined;
  /** Where this exercise is in the workout (1 based), when it is in the list. */
  position: { n: number; of: number } | null;
  /** The running rest, for the clock at the top right. */
  rest: Rest | null;
  onMenu: () => void;
};

export function ExerciseHead({ name, exerciseId, justDone = null, info, note, targetText, entry, position, rest, onMenu }: Props) {
  const [open, setOpen] = useState(false);
  const pin = usePinFits<HTMLHeadingElement>();
  // The label stays inside its 48 pt row: "1 of 6" on screen when "Exercise 1 of 6" would spill out of it.
  const label = useLabelFits<HTMLParagraphElement>(ROW_PX, position ? `${position.n}/${position.of}` : '');
  return (
    <div className={styles.head} data-testid="ex-head">
      <div className={styles.topLine}>
        <p ref={label.ref} className={`${styles.position} num`} data-testid="ex-position" data-short={label.short || undefined}>
          {position && (
            <>
              <span className={styles.word}>Exercise </span>
              {`${position.n} of ${position.of}`}
            </>
          )}
        </p>
        {/* PLAN HT1: a quiet way to the How to section at the end of the page (the name opens exercise info). */}
        <button type="button" className={`${styles.howTo} pressable`} onClick={(e) => scrollToHowTo(e.currentTarget)} data-testid="howto-chip">
          How to
        </button>
        {rest && <RestClock rest={rest} />}
        <button type="button" className={`${styles.moreButton} pressable`} onClick={onMenu} aria-label={`More for ${name}`}>
          <MoreIcon width={22} height={22} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
      {/* The name is the way to the demo and the form cues (board 03). The heading keeps the
          exercise's own name; the button inside it says what a tap does. */}
      {/* Pinned at the top once the page scrolls (SPEC 13.5: the name stays on screen with the current line). */}
      <h2 className={styles.exName} aria-label={name} style={{ viewTransitionName: 'ex-hero' }} ref={pin.ref} data-pin={pin.fits || undefined}>
        <button type="button" className={`${styles.nameButton} pressable`} onClick={() => setOpen(true)} aria-label={`How to do ${name}`} data-testid="ex-info-open">
          {name}
        </button>
        {justDone && <span className={styles.sweep} style={momentStyle(`sweep:${justDone}`)} aria-hidden="true" data-testid="ex-sweep" />}
      </h2>
      <p className={`${styles.exTarget} num`} data-testid="set-target">
        {targetText}
      </p>
      {/* A pair says so from the start, before any check (round 2, P9). */}
      {entry?.kind === 'pair' && entry.pairSize > 1 && (
        <p className={`${styles.pairLine} num`} data-testid="pair-line">
          {entry.pairSize > 2 ? 'Circuit' : 'Pair'} · {entry.pairIndex + 1} of {entry.pairSize}
        </p>
      )}
      {note && (
        <p className={styles.exNote} data-testid="set-plan">
          {note}
        </p>
      )}
      <ExerciseInfo open={open} onClose={() => setOpen(false)} name={name} info={info} exerciseId={exerciseId} />
    </div>
  );
}
