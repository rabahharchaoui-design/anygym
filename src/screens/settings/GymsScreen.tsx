import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { TopBar } from '../../ui/TopBar';
import { BackButton } from '../../ui/BackButton';
import { Button } from '../../ui/Button';
import { Sheet } from '../../ui/Sheet';
import { Skeleton } from '../../ui/Skeleton';
import { Toast, type ToastMessage } from '../../ui/Toast';
import { afterLanding, useNav } from '../../ui/nav';
import { collapseOut, expandIn } from '../../ui/collapse';
import type { Gym } from '../../db/types';
import { useLive } from '../../hooks/useLive';
import { db } from '../../db/schema';
import { addGym, undoDeleteGym, type GymDeleteReceipt, type NewGym } from '../../db/gymList';
import { gymLine, recentGyms } from '../../lib/gymPresets';
import { NewGymForm } from '../../components/gym/NewGymForm';
import { SwitchSheet, useActiveName } from '../../components/gym/MakeActive';
import { useGymSwitch } from '../../components/gym/useGymSwitch';
import styles from '../Settings.module.css';
import gymStyles from './Gyms.module.css';
import { useToastTimeout } from '../../ui/useToastTimeout';

let toastSeq = 0;

/** PLAN POL1: how long a deleted gym's row waits to be drawn before it folds away (frames). */
const LEAVING_WAIT_FRAMES = 30;

const isDeleted = (state: unknown): state is { gymDeleted: GymDeleteReceipt } =>
  typeof state === 'object' && state !== null && 'gymDeleted' in state && typeof (state as { gymDeleted: unknown }).gymDeleted === 'object';

/**
 * Settings → Gyms (PLAN 3.9, SPEC 3 and 19): every gym with its place and what it has, the active one
 * marked. Tap one to rename it, make it active, edit its equipment or delete it. + New gym adds one.
 */
export function GymsScreen() {
  const go = useNav();
  const navigate = useNavigate();
  const location = useLocation();
  const gyms = useLive(() => db.gyms.toArray(), [], { key: 'gyms.all' });
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const active = gyms.data?.find((g) => g.isActive) ?? gyms.data?.[0];
  const activeName = useActiveName();
  const sw = useGymSwitch(setToast, () => activeName.data);
  // PLAN POL1: a gym deleted on its page is still drawn in its row when the list comes back, then folds
  // away (ui/collapse); Undo opens its row again the same way.
  const [leaving, setLeaving] = useState<Gym | null>(null);
  const returning = useRef<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Back from a gym that was deleted: "Deleted Hotel gym · Undo" (SPEC 13.1: Undo, never a confirm).
  useEffect(() => {
    const state: unknown = location.state;
    if (!isDeleted(state)) return;
    const receipt = state.gymDeleted;
    navigate('/settings/gyms', { replace: true, state: null });
    setLeaving(receipt.gym);
    setToast({
      id: ++toastSeq,
      lead: 'Deleted',
      subject: receipt.gym.name,
      text: '',
      action: {
        label: 'Undo',
        onPress: () => {
          setToast(null);
          returning.current = receipt.gym.id;
          undoDeleteGym(receipt).catch(() => setToast({ id: ++toastSeq, text: 'Could not bring it back. Try again.' }));
        },
      },
    });
  }, [location.state, navigate]);

  useToastTimeout(toast, setToast);

  // Once the list has landed and been drawn with the row in it, the row folds away.
  const leavingId = leaving?.id ?? null;
  useEffect(() => {
    if (!leavingId) return;
    let frame = 0;
    let tries = 0;
    const look = () => {
      const row = listRef.current?.querySelector<HTMLElement>(`[data-leaving="${CSS.escape(leavingId)}"]`);
      if (row) return collapseOut(row, () => setLeaving(null));
      // Not drawn yet (the list still reading): a few more frames, then it is simply gone.
      if (++tries < LEAVING_WAIT_FRAMES) frame = requestAnimationFrame(look);
      else setLeaving(null);
    };
    const cancel = afterLanding(() => (frame = requestAnimationFrame(look)));
    return () => {
      cancel();
      cancelAnimationFrame(frame);
    };
  }, [leavingId]);
  const data = gyms.data;
  useLayoutEffect(() => {
    const id = returning.current;
    const row = id ? listRef.current?.querySelector<HTMLElement>(`[data-testid="gyms-row-${CSS.escape(id)}"]`) : null;
    if (!row) return;
    returning.current = null;
    expandIn(row);
  }, [data]);

  const add = async (input: NewGym) => {
    if (busy) return;
    setBusy(true);
    try {
      const gym = await addGym(input);
      setAdding(false);
      // PLAN 3.5j: the next step is right there ("+ New gym, Hotel gym, tap your equipment, Make active").
      const makeActive = () => {
        setToast(null);
        void sw.pick(gym);
      };
      setToast({ id: ++toastSeq, lead: 'Added', subject: gym.name, text: '', action: { label: 'Make active', onPress: makeActive } });
    } catch {
      setToast({ id: ++toastSeq, text: 'Could not add that gym. Try again.' });
    } finally {
      setBusy(false);
    }
  };

  const kept = gyms.data ?? [];
  const list = recentGyms(leaving && gyms.ready && !kept.some((g) => g.id === leaving.id) ? [...kept, leaving] : kept);
  return (
    <>
      <TopBar title="Gyms" leading={<BackButton plain to="/settings" label="Back to You" />} />
      <p className={gymStyles.intro}>Where you train. Each gym keeps its own equipment, plates and units.</p>
      {!gyms.ready ? (
        <Skeleton height={200} />
      ) : (
        <div className={styles.card} data-testid="gyms-list" ref={listRef}>
          {list.map((g) => {
            if (g.id === leaving?.id && !kept.some((k) => k.id === g.id))
              return (
                <div key={g.id} className={`${styles.linkRow}`} data-leaving={g.id} aria-hidden="true" {...{ inert: '' }}>
                  <span className={`${styles.unitText} ${gymStyles.grow}`}>
                    <span className={styles.unitLabel}>{g.name}</span>
                    <span className={styles.unitHint}>
                      {gymLine(g)} · {g.unit}
                    </span>
                  </span>
                </div>
              );
            const here = g.id === active?.id;
            return (
              <button
                key={g.id}
                type="button"
                className={`${styles.linkRow} pressable`}
                onClick={() => go(`/settings/gyms/${g.id}`, { kind: 'push' })}
                aria-current={here ? 'true' : undefined}
                data-testid={`gyms-row-${g.id}`}
                data-scroll-anchor={g.id}
              >
                <span className={`${styles.unitText} ${gymStyles.grow}`}>
                  <span className={styles.unitLabel}>
                    {g.name}
                    {here && <span className={gymStyles.active}> · Active</span>}
                  </span>
                  <span className={styles.unitHint}>
                    {gymLine(g)} · {g.unit}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      <div className={gymStyles.actions}>
        <Button variant="secondary" onClick={() => setAdding(true)} disabled={!gyms.ready} data-testid="settings-new-gym">
          + New gym
        </Button>
      </div>
      <Sheet open={adding} onClose={() => setAdding(false)} label="New gym" scroll footer>
        {adding && <NewGymForm unit={active?.unit ?? 'lb'} busy={busy} submitLabel="Add gym" onSubmit={(g) => void add(g)} />}
      </Sheet>
      <SwitchSheet sw={sw} fromName={activeName.data} />
      <Toast toast={toast} />
    </>
  );
}
