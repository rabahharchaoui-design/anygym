import { ChevronRight } from '../../ui/icons';
import { checkRowWords } from '../../lib/gymCheckRow';
import styles from './GymCheckRow.module.css';

/**
 * PLAN G1b (docs/gym-check-g1.md): the slim row under Today's gym pill for a gym whose equipment was
 * never asked: "Check what <gym> has", quiet words and a chevron (no fill, no banner). It opens the G1
 * check in the gym sheet.
 */
export function GymCheckRow({ name, onOpen }: { name: string; onOpen: () => void }) {
  return (
    <button type="button" className={`${styles.row} pressable`} onClick={onOpen} aria-haspopup="dialog" data-testid="gym-check-row">
      <span className={styles.words}>{checkRowWords(name)}</span>
      <ChevronRight className={styles.chevron} width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
    </button>
  );
}
