import { useRef, useState } from 'react';
import { EQUIPMENT_IDS, type DumbbellRange, type Gym, type Unit } from '../../db/types';
import { EquipmentStep } from '../../screens/intake/Steps';
import { Button } from '../../ui/Button';
import { SheetFooter } from '../../ui/Sheet';
import { takeToRack } from '../../ui/takeTo';
import { useReducedMotionLive } from '../../ui/useReducedMotionLive';
import { rackHold } from '../../lib/gymCheck';
import { useEquipmentEdit } from './useEquipmentEdit';
import styles from './Gym.module.css';

type Props = {
  /** The gym as saved right now (live): the check shows exactly what its record holds. */
  gym: Gym;
  busy: boolean;
  /** Looks right could not be saved: said here, in the sheet, with the button still there for Try again. */
  saveFailed?: boolean;
  /** PLAN G1c: the switch went through anyway (the check never blocks it): the words say you are there now. */
  switched?: boolean;
  onLooksRight: () => void;
  onNotNow: () => void;
};

/**
 * "What does <gym> have?" (PLAN G1, docs/gym-check-g1.md), inside the gym sheet before a switch to a
 * gym whose equipment was never confirmed. Everything it has, in the intake's picker; every tap
 * saves. Looks right confirms and switches; Not now switches and asks again next time. PLAN G1c: it
 * renders from the gym already loaded (no wait), and a failed Looks right still switches.
 */
export function GymCheck({ gym, busy, saveFailed = false, switched = false, onLooksRight, onNotNow }: Props) {
  const edit = useEquipmentEdit(gym);
  const reduce = useReducedMotionLive();
  const frame = useRef<HTMLDivElement>(null);
  const failWords = switched ? `You're at ${gym.name} now. Could not save that it looks right. Try again.` : 'Could not save that. Try again.';
  const dumbbells = gym.equipment.includes('dumbbells');
  // TF1 B: a half typed rack never touches the saved one. Nothing is written until the fields hold
  // a valid rack, and Looks right waits meanwhile, so the check is never confirmed on a rack the
  // fields do not show. Closing keeps the old rack and the check asks again next time.
  // The flag belongs to the fields as typed: it is cleared only when they really start over, that is
  // dumbbells turned off (the fields go; on again they start from the saved rack) or a unit change
  // (the fields are drawn again from the saved rack). Another tile tapped leaves it (bug hunt Dec 24).
  const [unfinishedIn, setUnfinishedIn] = useState<Unit | null>(null);
  const unfinished = unfinishedIn === gym.unit;
  const onRange = (r: DumbbellRange | undefined) => {
    setUnfinishedIn(r ? null : gym.unit);
    if (r) edit.onRange(r);
  };
  const onChange = (next: Parameters<typeof edit.onChange>[0]) => {
    if (!next.includes('dumbbells')) setUnfinishedIn(null);
    edit.onChange(next);
  };
  // No guessed rack: with dumbbells on, the heaviest is typed (or dumbbells turned off) before Looks right.
  const hold = rackHold(dumbbells, !!gym.dumbbellRange, unfinished);
  // PLAN G1c: pushed in (220 ms) and faded in (160 ms) on the motion tokens; Reduce Motion (live) fades only.
  return (
    <div className={styles.pushFrame} ref={frame}>
      <div className={`${styles.body} ${styles.push}`} data-reduce={reduce} data-testid="gym-check">
        <h2 className={styles.title}>What does {gym.name} have?</h2>
        {gym.city && <p className={styles.sub}>{gym.city}</p>}
        <p className={styles.checkHint}>Tap anything it doesn't have. Every tap saves.</p>
        <div className={styles.checkKit}>
          <EquipmentStep
            value={gym.equipment}
            onChange={onChange}
            askRange={dumbbells}
            range={gym.dumbbellRange ?? undefined}
            unit={gym.unit}
            onRange={onRange}
            choices={EQUIPMENT_IDS}
          />
        </div>
        <p className={styles.checkError} role="status" data-testid="gym-check-error">
          {saveFailed ? failWords : edit.error ? 'Could not save that. Try again.' : ''}
        </p>
        <SheetFooter>
          <div className={styles.footer}>
            <Button onClick={onLooksRight} disabled={busy || hold !== null} disabledReason={hold ?? undefined} onReason={() => takeToRack(frame.current)} data-commit data-testid="gym-check-ok">
              Looks right
            </Button>
            <Button variant="quiet" block onClick={onNotNow} disabled={busy} data-testid="gym-check-later">
              Not now
            </Button>
          </div>
        </SheetFooter>
      </div>
    </div>
  );
}
