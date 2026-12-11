import { EQUIPMENT_IDS, type Gym } from '../../db/types';
import { EquipmentStep } from '../../screens/intake/Steps';
import { Button } from '../../ui/Button';
import { SheetFooter } from '../../ui/Sheet';
import { useEquipmentEdit } from './useEquipmentEdit';
import styles from './Gym.module.css';

type Props = {
  /** The gym as saved right now (live): the check shows exactly what its record holds. */
  gym: Gym;
  busy: boolean;
  /** Looks right could not be saved: said here, in the sheet, with the button still there for Try again. */
  saveFailed?: boolean;
  onLooksRight: () => void;
  onNotNow: () => void;
};

/**
 * "What does <gym> have?" (PLAN G1, docs/gym-check-g1.md), inside the gym sheet before a switch to a
 * gym whose equipment was never confirmed. Everything it has, in the intake's picker; every tap
 * saves. Looks right confirms and switches; Not now switches and asks again next time.
 */
export function GymCheck({ gym, busy, saveFailed = false, onLooksRight, onNotNow }: Props) {
  const edit = useEquipmentEdit(gym);
  const dumbbells = gym.equipment.includes('dumbbells');
  // No guessed rack: with dumbbells on, it is typed (or dumbbells turned off) before Looks right.
  const rackMissing = dumbbells && !gym.dumbbellRange;
  return (
    <div className={styles.body} data-testid="gym-check">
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
          onRange={edit.onRange}
          choices={EQUIPMENT_IDS}
        />
      </div>
      <p className={styles.checkError} role="status" data-testid="gym-check-error">
        {edit.error || saveFailed ? 'Could not save that. Try again.' : ''}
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
  );
}
