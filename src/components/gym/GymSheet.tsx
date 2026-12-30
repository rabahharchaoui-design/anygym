import { useLayoutEffect, useState } from 'react';
import { Sheet } from '../../ui/Sheet';
import { BackButton } from '../../ui/BackButton';
import { CheckIcon, PlusIcon } from '../../ui/icons';
import { TYPE_ICON } from './gymIcons';
import { useNav } from '../../ui/nav';
import { useLive } from '../../hooks/useLive';
import { db } from '../../db/schema';
import { addGym, type NewGym } from '../../db/gymList';
import type { Gym } from '../../db/types';
import { gymLine, recentGyms } from '../../lib/gymPresets';
import type { ToastMessage } from '../../ui/Toast';
import { NewGymForm } from './NewGymForm';
import { SwitchPreview } from './SwitchPreview';
import { GymCheck } from './GymCheck';
import { confirmGymEquipment, lastWorkoutAt, lastWorkouts } from '../../db/gymCheck';
import { confirmIsOld, needsGymCheck } from '../../lib/gymCheck';
import { useGymSwitch } from './useGymSwitch';
import styles from './Gym.module.css';

type Props = {
  open: boolean;
  onClose: () => void;
  active: Gym | undefined;
  onToast: (t: ToastMessage) => void;
  /** Inside a workout: no way out to Settings from here (the workout stays on screen). */
  inWorkout?: boolean;
  /** PLAN G1b: opened from Today's "Check what <gym> has" row: the check of the active gym first. */
  checkFirst?: boolean;
  /** PLAN G1b: Not now on that check (nothing saved; Today hides the row until the next day). */
  onCheckLater?: () => void;
};

/**
 * The gym sheet (PLAN 3.9, SPEC 19): recent gyms, the active one checked; one tap on another one
 * switches (two taps from the pill). "+ New gym" adds one from a preset and switches to it. In the
 * middle of a workout, a switch that changes it shows the preview first. PLAN G1: a gym whose
 * equipment was never confirmed asks "What does <gym> have?" first (before that preview).
 */
export function GymSheet({ open, onClose, active, onToast, inWorkout = false, checkFirst = false, onCheckLater }: Props) {
  const go = useNav();
  const [view, setView] = useState<'list' | 'new'>('list');
  const [adding, setAdding] = useState(false);
  // PLAN G1: the gym being checked before the switch, and the Looks right save in flight.
  const [checkId, setCheckId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // A failed Looks right save is said inside the sheet (the page toast sits under it); the sheet stays for Try again.
  const [saveFailed, setSaveFailed] = useState(false);
  const gyms = useLive(() => db.gyms.toArray(), []);
  const sw = useGymSwitch(onToast, () => active?.name);
  const { cancel } = sw;
  // Before paint, so a sheet opened on the check never shows the list for a frame.
  useLayoutEffect(() => {
    if (!open) return;
    setView('list');
    setCheckId(checkFirst && active ? active.id : null);
    setSaveFailed(false);
    cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // PLAN G1c: when the last finished workout at each gym was, read from the saved workouts while the
  // sheet is open (never stored, so it follows a Finish, its Undo, a delete, an import or a restore).
  const lastAt = useLive(() => (open ? lastWorkouts() : Promise.resolve(null)), [open]);

  /** Ask first? Answered at once from what is loaded; only an old confirmation tapped before that read lands waits for it. */
  const asks = (gym: Gym): boolean | Promise<boolean> => {
    const now = Date.now();
    if (!confirmIsOld(gym, now)) return needsGymCheck(gym, active?.id, now);
    const known = lastAt.data;
    if (known) return needsGymCheck(gym, active?.id, now, known.get(gym.id));
    return lastWorkoutAt(gym.id)
      .catch(() => undefined)
      .then((last) => needsGymCheck(gym, active?.id, now, last));
  };

  const switchTo = async (gym: Pick<Gym, 'id' | 'name'>) => {
    const done = await sw.pick(gym);
    // Switched: the sheet closes. Waiting for the preview, or failed: the check is over either way.
    setCheckId(null);
    if (done) onClose();
  };

  const openCheck = (id: string) => {
    setSaveFailed(false);
    setCheckId(id);
  };
  const pick = (gym: Gym) => {
    if (gym.id === active?.id) return onClose();
    const ask = asks(gym);
    if (ask === true) return openCheck(gym.id);
    if (ask === false) return void switchTo(gym);
    void ask.then((yes) => (yes ? openCheck(gym.id) : switchTo(gym)));
  };

  const checking = checkId ? gyms.data?.find((g) => g.id === checkId) : undefined;
  /**
   * Looks right: confirmed, then the switch. Not now: the switch only (nothing written), so it asks
   * again next time. PLAN G1c: the check never blocks the switch: a failed confirm still switches,
   * and the sheet stays on the check to say so (Looks right tries the save again).
   */
  const finishCheck = async (confirm: boolean) => {
    if (!checking || saving) return;
    setSaving(true);
    setSaveFailed(false);
    let failed = false;
    if (confirm) await confirmGymEquipment(checking.id).catch(() => (failed = true));
    try {
      // Already there (Today's row, or Try again after a failed save switched): done when it saved.
      // PLAN G1b: Not now there writes nothing; Today only hides its row until the next day.
      if (checking.id === active?.id) {
        if (!confirm) onCheckLater?.();
        if (failed) setSaveFailed(true);
        else onClose();
        return;
      }
      const done = await sw.pick(checking);
      if (failed) return setSaveFailed(true);
      setCheckId(null);
      if (done) onClose();
    } finally {
      setSaving(false);
    }
  };

  const add = async (input: NewGym) => {
    if (adding) return;
    setAdding(true);
    try {
      const gym = await addGym(input);
      if (await sw.pick(gym)) onClose();
    } catch {
      onToast({ id: Date.now(), text: 'Could not add that gym. Try again.' });
    } finally {
      setAdding(false);
    }
  };

  const confirming = sw.pending !== null;
  const back = confirming ? () => sw.cancel() : checking ? () => setCheckId(null) : view === 'new' ? () => setView('list') : null;
  const list = recentGyms(gyms.data ?? []);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={confirming ? 'Switch gym' : checking ? 'Gym check' : view === 'new' ? 'New gym' : 'Gyms'}
      scroll
      footer={confirming || !!checking || view === 'new'}
      header={back ? <BackButton onPress={back} label={confirming ? 'Back to gyms' : 'Back to gyms'} /> : undefined}
    >
      {confirming ? (
        <SwitchPreview pending={sw.pending!} fromName={active?.name} busy={sw.busy} unsaved={saveFailed} onConfirm={() => void sw.confirm().then((ok) => ok && onClose())} onStay={onClose} />
      ) : checking ? (
        <GymCheck key={checking.id} gym={checking} busy={saving || sw.busy} saveFailed={saveFailed} switched={checking.id === active?.id} onLooksRight={() => void finishCheck(true)} onNotNow={() => void finishCheck(false)} />
      ) : view === 'new' ? (
        <NewGymForm unit={active?.unit ?? 'lb'} busy={adding || sw.busy} submitLabel="Add and switch" onSubmit={(g) => void add(g)} />
      ) : (
        <div className={styles.body} data-testid="gym-sheet">
          <h2 className={styles.title}>Where are you training?</h2>
          <ul className={styles.list}>
            {list.map((g) => {
              const Icon = TYPE_ICON[g.type];
              const here = g.id === active?.id;
              return (
                <li key={g.id}>
                  <button
                    type="button"
                    className={`${styles.row} pressable`}
                    aria-current={here ? 'true' : undefined}
                    disabled={sw.busy}
                    onClick={() => pick(g)}
                    data-testid={`gym-${g.id}`}
                    data-start-waits
                  >
                    <span className={styles.tile} aria-hidden="true">
                      <Icon width={22} height={22} strokeWidth={2} />
                    </span>
                    <span className={styles.text}>
                      <span className={styles.name}>{g.name}</span>
                      <span className={styles.line}>{gymLine(g)}</span>
                    </span>
                    {here && <CheckIcon className={styles.check} strokeWidth={3} aria-label="Active" />}
                  </button>
                </li>
              );
            })}
            <li>
              <button type="button" className={`${styles.row} pressable`} onClick={() => setView('new')} data-testid="new-gym-row">
                <span className={`${styles.tile} ${styles.newTile}`} aria-hidden="true">
                  <PlusIcon width={22} height={22} strokeWidth={2.4} />
                </span>
                <span className={styles.text}>
                  <span className={styles.name}>New gym</span>
                  <span className={styles.line}>Hotel, home, a park or a full gym</span>
                </span>
              </button>
            </li>
          </ul>
          {!inWorkout && (
            <button
              type="button"
              className={`${styles.link} pressable`}
              onClick={() => {
                onClose();
                go('/settings/gyms', { kind: 'push' });
              }}
              data-testid="edit-gyms"
            >
              Edit gyms
            </button>
          )}
        </div>
      )}
    </Sheet>
  );
}
