// The middle of the exercise view (Monolith board 02, PLAN M17): the loaded bar drawing and ONE giant
// weight with its unit, for the set that is next. A tap opens that set's weight picker. The numbers are
// the row's own (lib/setTable prints them, lib/load draws the plates); nothing is worked out here.
import { memo } from 'react';
import type { Load, PlateColors, Unit } from '../../db/types';
import { keptCell, weightCell, type PendingRow } from '../../lib/setTable';
import { DataField } from '../../ui/DataField';
import { BarPicture } from '../../components/load/BarPicture';
import { useMedia } from '../../hooks/useMedia';
import styles from './WeightHero.module.css';

type Props = {
  kind: Load['kind'];
  unit: Unit;
  row: PendingRow;
  /** "Set 2", "Warm up": the small label over the number. */
  label: string;
  colorMode: PlateColors;
  onPick: (row: PendingRow) => void;
};

/** The plates per side to draw, only when the row really knows them (no drawing is better than a guess). */
function platesOf(kind: Load['kind'], row: PendingRow): readonly number[] | null {
  if (kind !== 'barbell' && kind !== 'plate_machine') return null;
  if (row.kept) return null;
  if (row.load) return row.load.kind === kind && row.load.perSide ? row.load.perSide : null;
  return row.plates.length ? row.plates : null;
}

function WeightHeroView({ kind, unit, row, label, colorMode, onPick }: Props) {
  // PLAN M17f: 800, was 700. Since Log set is pinned under the page (M17 round 4/5) its block takes
  // about 80 px: on a 763 pt tall Pro Max in Safari the drawing pushed the current line under it.
  const short = useMedia('(max-height: 800px)');
  const value = row.kept ? keptCell(row.kept, kind, unit) : weightCell(kind, row.load, row.plates, unit);
  // "Just you" is words, not a weight: no unit after it. A kept pick carries its own unit when it differs.
  const words = !/\d/.test(value);
  const shownUnit = !value || words || (row.kept && row.kept.unit !== unit) ? undefined : unit;
  // A short screen (Safari on an SE, an iPhone 15 or a Pro Max, the 320 floor) keeps its room for the set lines: the number alone, the
  // drawing is one tap away in the weight picker.
  const plates = short ? null : platesOf(kind, row);
  return (
    <div className={styles.hero}>
      {plates && (
        <div className={styles.bar} aria-hidden="true" data-testid="hero-bar">
          <BarPicture unit={row.load?.unit ?? unit} perSide={plates} colorMode={colorMode} horn={kind === 'plate_machine'} barId={row.load?.kind === 'barbell' ? row.load.barId : undefined} maxHeight={48} chips={false} />
        </div>
      )}
      <button
        type="button"
        className={`${styles.pick} pressable`}
        onClick={() => onPick(row)}
        aria-label={value ? `${label}: ${value}${shownUnit ? ` ${shownUnit}` : ''}. Change the weight` : `${label}: pick a weight`}
        data-testid="weight-hero"
      >
        <DataField label={value ? label : `${label}: pick a weight`} value={value || null} unit={shownUnit} size="hero" inline numberTestId="weight-hero-value" />
      </button>
    </div>
  );
}

export const WeightHero = memo(WeightHeroView);
