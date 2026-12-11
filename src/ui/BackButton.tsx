import { Link } from 'react-router-dom';
import { ChevronLeft } from './icons';
import { useNav } from './nav';
import { backTo } from './backTrail';
import styles from './BackButton.module.css';

type Props = {
  label: string;
  /** PLAN M14 (Monolith): no circle and no outline, the chevron and a word on graphite. PLAN M19b:
   * the word is where it goes back to when the label names it ("Back to You" shows "You"), else "Back". */
  plain?: boolean;
} & ({ to: string; onPress?: never } | { onPress: () => void; to?: never });

/**
 * The back mark (SPEC 23.1; Monolith, PLAN M15): a plain chevron in a 48 pt hit area, no boxed square;
 * `plain` adds the word "Back". With `to` it is a
 * link that goes back to that screen (one history step when it is the entry below, backTrail.ts); with `onPress` the screen decides what back means.
 */
/** The word a plain back shows (PLAN M19b, iOS style): the screen it returns to, named like its tab. */
export function backWord(label: string): string {
  return /^Back to ([A-Z][a-z]+)$/.exec(label)?.[1] ?? 'Back';
}

export function BackButton({ label, to, onPress, plain }: Props) {
  const go = useNav();
  const face = (
    <span className={styles.face} aria-hidden="true" data-plain={plain || undefined}>
      <ChevronLeft className={styles.chevron} strokeWidth={2.4} />
      {plain && <span className={styles.word}>{backWord(label)}</span>}
    </span>
  );
  if (to !== undefined) {
    return (
      <Link
        to={to}
        aria-label={label}
        className={styles.hit}
        data-plain={plain || undefined}
        onClick={(e) => {
          e.preventDefault();
          backTo(go, to);
        }}
      >
        {face}
      </Link>
    );
  }
  return (
    <button type="button" aria-label={label} className={styles.hit} data-plain={plain || undefined} onClick={onPress}>
      {face}
    </button>
  );
}
