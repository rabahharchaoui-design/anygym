import { useState } from 'react';
import { EQUIPMENT_IDS, type DumbbellRange, type Gym } from '../../db/types';
import { EquipmentStep } from '../../screens/intake/Steps';
import { Button } from '../../ui/Button';
import { SheetFooter } from '../../ui/Sheet';
import { useReducedMotionLive } from '../../ui/useReducedMotionLive';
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
  const failWords = switched ? `You're at ${gym.name} now. Could not save that it looks right. Try again.` : 'Could not save that. Try again.';
  const dumbbells = gym.equipment.includes('dumbbells');
  // TF1 B: a rack cleared or left incomplete in the fields clears the saved one (as in Settings), so
  // the workout never offers its weights; Looks right waits from the tap on, not from the save.
  const [rackCleared, setRackCleared] = useState(false);
  const onRange = (r: DumbbellRange | undefined) => {
    if (r) {
      setRackCleared(false);
      edit.onRange(r);
    } else if (edit.clearRange()) setRackCleared(true);
  };
  // No guessed rack: with dumbbells on, the heaviest is typed (or dumbbells turned off) before Looks right.
  const rackMissing = dumbbells && (!gym.dumbbellRange || rackCleared);
  // PLAN G1c: pushed in (220 ms) and faded in (160 ms) on the motion tokens; Reduce Motion (live) fades only.
  return (
    <div className={styles.pushFrame}>
      <div className={`${styles.body} ${styles.push}`} data-reduce={reduce} data-testid="gym-check">
        <h2 className={styles.title}>What does {gym.name} have?</h2>
        {gym.city && <p className={styles.sub}>{gym.city}</p>}
        <p className={styles.checkHint}>Tap anything it doesn't have. Every tap saves.</p>
        <div className={styles.checkKit}>
          <EquipmentStep
            value={gym.equipment}
            onChange={edit.onChange}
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
            <Button onClick={onLooksRight} disabled={busy || rackMissing} disabledReason={rackMissing ? 'Type the dumbbells it has' : undefined} data-commit data-testid="gym-check-ok">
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
