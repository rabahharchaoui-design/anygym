import { useState } from 'react';
import { useActiveGym } from '../db/useActiveGym';
import { ChevronDown } from '../ui/icons';
import type { ToastMessage } from '../ui/Toast';
// Only its styles stay in the first download, in their old place (scripts/eagerCss.ts).
import 'virtual:eager-css/components/gym/GymSheet';
import { lazySheet } from './LazySheet';
import { GymCheckRow } from './gym/GymCheckRow';
import { useCheckLater } from './gym/useCheckLater';
import { useOldSwitchAsk } from './gym/useOldSwitchAsk';
import { showsCheckRow } from '../lib/gymCheckRow';
import styles from './gym/Gym.module.css';

/** The gym sheet brings the equipment questions and their pictures: its own file, fetched once the screen has loaded. */
const GymSheet = lazySheet(() => import('./gym/GymSheet').then((m) => m.GymSheet), 'Gyms');

type Props = {
  /** `start` keeps it flush left in a row (the day list), `end` flush right (Today, Run). */
  /** 'label' (Today, board 01): a small outlined label under the title, flush left. */
  align?: 'start' | 'end' | 'label';
  /** Where the switch's "Now at … · Undo" goes: the screen's own toast. */
  onToast?: (t: ToastMessage) => void;
  /** Inside a workout: the sheet offers no way out to Settings. */
  inWorkout?: boolean;
  /** A still copy (drawn under the edge swipe): the same pill, nothing to tap, no sheet. */
  still?: boolean;
  /**
   * PLAN G1b (Today only, false during a workout): a gym whose equipment was never asked gets the
   * slim "Check what <gym> has" row under the pill, opening the G1 check in the sheet.
   */
  askCheck?: boolean;
};

/**
 * The gym pill (SPEC 3, 19, PLAN 3.9): "My Gym ▾" on Today, the day list and Run. One tap opens the
 * gym sheet; one more on a gym switches. Space is reserved so nothing shifts while it loads.
 */
export function GymPill({ align = 'end', onToast, inWorkout = false, still = false, askCheck = false }: Props) {
  const gym = useActiveGym();
  const [open, setOpen] = useState(false);
  // PLAN G1b: the sheet opened from the row starts on the check of the gym you are at.
  const [checkFirst, setCheckFirst] = useState(false);
  const later = useCheckLater();
  const old = useOldSwitchAsk(gym, askCheck);
  const row = askCheck && !still && !!onToast && showsCheckRow(gym, { inWorkout, later: later.later, today: later.today, oldSwitch: old.ask });
  const face = (
    <span className={styles.pillFace}>
      <span className={styles.pillName}>{gym?.name ?? ''}</span>
      <ChevronDown className={styles.pillChevron} strokeWidth={2.4} aria-hidden="true" />
    </span>
  );
  if (still || !onToast) {
    return (
      <span className={`${styles.pill} ${styles.pillStill}`} data-align={align} data-ready={gym ? 'true' : 'false'} aria-hidden="true">
        {face}
      </span>
    );
  }
  return (
    <>
      <button
        type="button"
        className={`${styles.pill} pressable`}
        data-align={align}
        data-ready={gym ? 'true' : 'false'}
        disabled={!gym}
        aria-haspopup="dialog"
        aria-label={gym ? `${gym.name}, switch gym` : 'Switch gym'}
        onClick={() => {
          setCheckFirst(false);
          setOpen(true);
        }}
        data-testid="gym-pill"
      >
        {face}
      </button>
      {row && gym && (
        <GymCheckRow
          name={gym.name}
          onOpen={() => {
            setCheckFirst(true);
            setOpen(true);
          }}
        />
      )}
      <GymSheet open={open} onClose={() => setOpen(false)} active={gym} onToast={onToast} inWorkout={inWorkout} checkFirst={checkFirst} onCheckLater={() => {
          if (!gym) return;
          later.snooze(gym.id);
          old.done();
        }} />
    </>
  );
}
