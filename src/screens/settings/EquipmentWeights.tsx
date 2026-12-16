import { useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { TopBar } from '../../ui/TopBar';
import { BackButton } from '../../ui/BackButton';
import { Skeleton } from '../../ui/Skeleton';
import { useLive } from '../../hooks/useLive';
import { db } from '../../db/schema';
import { exerciseNameOf } from '../../data/importMatch';
import { equipmentWeightRows, GROUP_TITLES, sidesText, type WeightGroup, type WeightRow } from '../../lib/equipmentWeights';
import { EquipmentWeightSheet } from '../../components/load/EquipmentWeightSheet';
import styles from '../Settings.module.css';
import gymStyles from './Gyms.module.css';

const GROUPS: WeightGroup[] = ['bars', 'plate_machines', 'stacks'];

/**
 * Gyms → a gym → Equipment weights (PLAN 7.2, SPEC 5.3 and 8.7): the bar and machine weights this gym
 * has or was answered at, each changed with the same sheet the first use prompt asks with. A value
 * never given says "Not set". The next workout's numbers read the saved answer (db/equipment.ts).
 */
export function EquipmentWeights() {
  const { gymId = '' } = useParams();
  const gym = useLive(() => db.gyms.get(gymId), [gymId]);
  // The row last opened stays while the sheet slides away.
  const [sheet, setSheet] = useState<{ row: WeightRow; open: boolean } | null>(null);
  const g = gym.data;

  if (gym.ready && !gym.error && !g) return <Navigate to="/settings/gyms" replace />;
  const rows = g ? equipmentWeightRows(g, exerciseNameOf) : [];
  const row = sheet?.row;

  return (
    <>
      <TopBar title="Equipment weights" leading={<BackButton plain to={`/settings/gyms/${gymId}`} label="Back to the gym" />} />
      {!g ? (
        <Skeleton height={240} />
      ) : (
        <>
          {rows.length === 0 && (
            <p className={styles.note} data-testid="weights-empty">
              This gym has no equipment that needs a weight.
            </p>
          )}
          {GROUPS.map((group) => {
            const mine = rows.filter((r) => r.group === group);
            if (mine.length === 0) return null;
            return (
              <section key={group} className={styles.group} aria-labelledby={`weights-${group}`}>
                <h2 id={`weights-${group}`} className={styles.groupTitle}>
                  {GROUP_TITLES[group]}
                </h2>
                <div className={styles.card}>
                  {mine.map((r) => (
                    <WeightButton key={r.id} row={r} onOpen={() => setSheet({ row: r, open: true })} />
                  ))}
                </div>
              </section>
            );
          })}
          <p className={gymStyles.note}>Other machines are asked the first time you use them here, then show up on this page.</p>
          {row && (
            <EquipmentWeightSheet
              open={sheet.open}
              onClose={() => setSheet({ row, open: false })}
              gymId={g.id}
              unit={g.unit}
              machineId={row.id}
              kind={row.kind}
              {...(row.group === 'plate_machines' ? { sides: { horns: g.machineHorns?.[row.id] ?? null, onSaved: () => undefined } } : {})}
            />
          )}
        </>
      )}
    </>
  );
}

function WeightButton({ row, onOpen }: { row: WeightRow; onOpen: () => void }) {
  const sides = sidesText(row.horns);
  return (
    <button type="button" className={`${styles.linkRow} pressable`} onClick={onOpen} data-testid={`weight-row-${row.id}`}>
      <span className={styles.unitText}>
        <span className={styles.unitLabel}>{row.name}</span>
        {sides && <span className={styles.unitHint}>{sides}</span>}
      </span>
      <span className={styles.value} data-testid={`weight-value-${row.id}`} data-unset={row.value === null || undefined}>
        {row.value ?? 'Not set'}
      </span>
    </button>
  );
}
