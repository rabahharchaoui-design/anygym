import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { TopBar } from '../../ui/TopBar';
import { BackButton } from '../../ui/BackButton';
import { Skeleton } from '../../ui/Skeleton';
import { Toast, undoToast, type ToastMessage } from '../../ui/Toast';
import { MakeActive } from '../../components/gym/MakeActive';
import { useLive } from '../../hooks/useLive';
import { db } from '../../db/schema';
import { useEquipmentEdit, type ClearedRack } from '../../components/gym/useEquipmentEdit';
import { EQUIPMENT_IDS } from '../../db/types';
import { EquipmentStep } from '../intake/Steps';
import styles from '../Settings.module.css';
import gymStyles from './Gyms.module.css';
import { useToastTimeout } from '../../ui/useToastTimeout';
import { afterLanding } from '../../ui/nav';
import { takeToRack, type CameFrom } from '../../ui/takeTo';

/**
 * A gym's equipment (PLAN 3.9, SPEC 3): the intake's picture picker, grouped, each group with its
 * All. Every tap saves. With dumbbells on, their range is asked right under them; until it is given
 * the gym counts as having no dumbbells it can load (no guessed range). PLAN 3.5j: the heaviest
 * dumbbell may be typed in kg or lb, and Make active is right under the equipment.
 */
let toastSeq = 0;

export function GymEquipment() {
  const { gymId = '' } = useParams();
  const gym = useLive(() => db.gyms.get(gymId), [gymId]);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  useToastTimeout(toast, setToast);
  const g = gym.data;
  const edit = useEquipmentEdit(g);
  // Open bug Dec 11: clearing the heaviest clears the saved rack with an Undo (like a units change) that
  // puts back exactly that rack; the fields are drawn again once it is back. A rack typed since closes it.
  const clearToast = useRef<number | null>(null);
  const [undone, setUndone] = useState<{ pending: boolean; n: number }>({ pending: false, n: 0 });
  const back = !!g?.dumbbellRange;
  useEffect(() => {
    if (undone.pending && back) setUndone((u) => ({ pending: false, n: u.n + 1 }));
  }, [undone.pending, back]);
  const undo = async (was: ClearedRack) => {
    setToast(null);
    try {
      await edit.restoreRange(was);
      setUndone((u) => ({ ...u, pending: true }));
    } catch {
      setToast({ id: ++toastSeq, text: 'Could not undo that. Try again.', action: { label: 'Try again', onPress: () => void undo(was) } });
    }
  };
  const range = (r: Parameters<typeof edit.onRange>[0]) => {
    if (r) {
      if (clearToast.current !== null) setToast((t) => (t?.id === clearToast.current ? null : t));
      clearToast.current = null;
      edit.onRange(r);
      return;
    }
    const was = edit.clearRange();
    if (!was) return;
    clearToast.current = ++toastSeq;
    setToast(undoToast(clearToast.current, 'Dumbbell rack cleared', () => void undo(was)));
  };
  // Sent here by a picker with no rack: Back returns there, and the rack's first empty field is brought into view.
  const from = (useLocation().state ?? {}) as CameFrom;
  const kit = useRef<HTMLDivElement>(null);
  const drawn = !!g;
  useEffect(() => (from.rack && drawn ? afterLanding(() => takeToRack(kit.current)) : undefined), [from.rack, drawn]);
  if (gym.ready && !gym.error && !g) return <Navigate to="/settings/gyms" replace />;

  return (
    <>
      <TopBar title="Equipment" leading={<BackButton plain to={from.back ?? `/settings/gyms/${gymId}`} label={from.backLabel ?? 'Back to the gym'} />}>
        {g && <p className={gymStyles.meta}>{g.name}</p>}
      </TopBar>
      {!g ? (
        <Skeleton height={320} />
      ) : (
        <div className={gymStyles.picker} ref={kit} data-testid="gym-equipment">
          <EquipmentStep
            key={undone.n}
            value={g.equipment}
            onChange={edit.onChange}
            askRange={g.equipment.includes('dumbbells')}
            range={g.dumbbellRange ?? undefined}
            unit={g.unit}
            // TF1-quicksettings: a cleared or incomplete rack clears the saved one (never the old maximum kept), with Undo.
            onRange={range}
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
