import { useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { TopBar } from '../../ui/TopBar';
import { BackButton } from '../../ui/BackButton';
import { Skeleton } from '../../ui/Skeleton';
import { Toast, type ToastMessage } from '../../ui/Toast';
import { MakeActive } from '../../components/gym/MakeActive';
import { useLive } from '../../hooks/useLive';
import { db } from '../../db/schema';
import { useEquipmentEdit } from '../../components/gym/useEquipmentEdit';
import { EQUIPMENT_IDS } from '../../db/types';
import { EquipmentStep } from '../intake/Steps';
import styles from '../Settings.module.css';
import gymStyles from './Gyms.module.css';
import { useToastTimeout } from '../../ui/useToastTimeout';

/**
 * A gym's equipment (PLAN 3.9, SPEC 3): the intake's picture picker, grouped, each group with its
 * All. Every tap saves. With dumbbells on, their range is asked right under them; until it is given
 * the gym counts as having no dumbbells it can load (no guessed range). PLAN 3.5j: the heaviest
 * dumbbell may be typed in kg or lb, and Make active is right under the equipment.
 */
export function GymEquipment() {
  const { gymId = '' } = useParams();
  const gym = useLive(() => db.gyms.get(gymId), [gymId]);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  useToastTimeout(toast, setToast);
  const g = gym.data;
  const edit = useEquipmentEdit(g);
  if (gym.ready && !gym.error && !g) return <Navigate to="/settings/gyms" replace />;

  return (
    <>
      <TopBar title="Equipment" leading={<BackButton plain to={`/settings/gyms/${gymId}`} label="Back to the gym" />}>
        {g && <p className={gymStyles.meta}>{g.name}</p>}
      </TopBar>
      {!g ? (
        <Skeleton height={320} />
      ) : (
        <div className={gymStyles.picker} data-testid="gym-equipment">
          <EquipmentStep
            value={g.equipment}
            onChange={edit.onChange}
            askRange={g.equipment.includes('dumbbells')}
            range={g.dumbbellRange ?? undefined}
            unit={g.unit}
            // TF1-quicksettings: a cleared or incomplete rack clears the saved one (never the old maximum kept).
            onRange={(r) => (r ? edit.onRange(r) : edit.clearRange())}
            choices={EQUIPMENT_IDS}
          />
          <p className={styles.error} role="status">
            {edit.error ? 'Could not save that. Try again.' : ''}
          </p>
          <MakeActive gym={g} onToast={setToast} />
        </div>
      )}
      <Toast toast={toast} />
    </>
  );
}
