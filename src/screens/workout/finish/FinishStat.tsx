import type { CSSProperties, ReactNode } from 'react';
import { splitPrinted } from '../../../lib/printedUnit';
import { numberUnitEm, type DataFieldSize } from '../../../ui/dataFieldFit';
import { Odometer } from '../../../ui/Odometer';
import styles from './Finish.module.css';

type Props = {
  label: string;
  /** As the logic printed it: "58,320 lb", "12", "45 min". */
  printed: string;
  /** Words that are not a number to roll ("<1 min", "Over 4 h"): shown as they are. */
  words?: boolean;
  size: DataFieldSize;
  testId: string;
  /** Roll up from zero, starting after this many ms; undefined: already landed. */
  countFrom?: number;
  /** PLAN FIT1: a short line on the label's row, at its right ("+12% vs last time"). */
  note?: ReactNode;
};

/**
 * One of the finish screen's numbers (PLAN M18b, compact since FIT1): a small capital label (with an
 * optional note at its right), the number as big as its step and the width allow (the unit smaller
 * after it, so a 5 digit Total lifted keeps its "lb" with the largest text), rolling up from 0. The
 * fit is the data field's (ui/dataFieldFit): Sets and Time share a row, so each fits its own half.
 */
export function FinishStat({ label, printed, words, size, testId, countFrom, note }: Props) {
  const [value, unit] = words ? [printed, ''] : splitPrinted(printed);
  const fit = {
    '--fs-em': numberUnitEm(value, unit, size).toFixed(3),
  } as CSSProperties;
  return (
    <div className={styles.stat} data-size={size} data-seq="stat">
      <span className={styles.statHead}>
        <span className={styles.statLabel}>{label}</span>
        {note}
      </span>
      <span className={`${styles.statValue} num`} style={fit} data-testid={testId}>
        {words ? printed : <Odometer key={countFrom === undefined ? 'still' : 'count'} value={value} unit={unit || undefined} countUp={countFrom !== undefined} delay={countFrom} stagger={50} />}
      </span>
    </div>
  );
}
