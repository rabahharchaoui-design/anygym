// PLAN YOU1: the You tab's header. The giant title is the first name ("You" when there is none) on
// one line, shrinking to fit. Above it, the one round shape here: a 56 pt circle with the photo, or
// the name's first letter in ice blue on graphite. No name and no photo: no circle, the header as it
// always was. Tapping the circle opens the phone's photo picker (a file input: no camera prompt);
// with a photo it opens a sheet to choose another or Remove (Undo in the toast, never a confirm).
import { useEffect, useRef, useState } from 'react';
import { TopBar } from '../../ui/TopBar';
import { Sheet } from '../../ui/Sheet';
import { Button } from '../../ui/Button';
import { FilePicker } from '../../ui/FilePicker';
import { undoToast, type ToastMessage } from '../../ui/Toast';
import { cleanName, displayName, monogram } from '../../lib/profileName';
import { PhotoError } from '../../lib/profilePhotoEncode';
import { isStorageFull } from '../../lib/storageFull';
import { choosePhoto, dropPhoto, putPhotoBack, type ProfilePhoto, type RemovedPhoto } from '../../hooks/useYou';
import { YouLevel } from './YouLevel';
import styles from './YouHeader.module.css';
// The sheet's words look like the Auto level up sheet's (one copy of that style).
import sheetStyles from './AutoLevelUp.module.css';

type Props = { name: string; photo: ProfilePhoto; toast: (make: (id: number) => ToastMessage) => void; /** Takes that toast away, if it is still the one showing. */ clearToast: (id: number) => void; /** Goes up with every restore: what was removed before one is not offered back into the restored data. */ restores: number };

const FULL = 'Your phone is full, so the photo was not saved. Free some space and try again.';
const FAILED = 'Could not save the photo. Try again.';

export function YouHeader({ name, photo, toast, clearToast, restores }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  // The photo last removed and the toast offering it back, until it is back, a new one is saved or a backup is restored.
  const removed = useRef<{ row: RemovedPhoto; toastId: number } | null>(null);
  const letter = monogram(name);
  const round = photo.url || letter;

  /** Says `text`, with Undo while there is a removed photo to bring back (a failed pick must not lose it). */
  const say = (text: string) =>
    toast((id) => {
      if (!removed.current) return { id, text };
      removed.current.toastId = id;
      return undoToast(id, text, () => void undo());
    });

  /** There is nothing to bring back any more: the offer goes, also from the screen. */
  const endOffer = () => {
    if (removed.current) clearToast(removed.current.toastId);
    removed.current = null;
  };
  // A photo is there again (put back, picked, or saved by another copy of the app), or a backup came in.
  useEffect(() => {
    if (photo.url) endOffer();
  }, [photo.url]);
  useEffect(endOffer, [restores]);

  const undo = async () => {
    const was = removed.current;
    if (!was) return;
    try {
      await putPhotoBack(was.row);
      if (removed.current === was) endOffer();
    } catch {
      say(FAILED);
    }
  };

  const pick = async (file: File) => {
    setBusy(true);
    try {
      await choosePhoto(file);
      endOffer();
    } catch (e) {
      say(e instanceof PhotoError ? e.message : isStorageFull(e) ? FULL : FAILED);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setSheet(false);
    try {
      const was = await dropPhoto();
      if (!was) return;
      removed.current = { row: was, toastId: 0 };
      say('Photo removed');
    } catch {
      toast((id) => ({ id, text: 'Could not remove the photo. Try again.' }));
    }
  };

  const circle = round ? (
    <button
      type="button"
      className={`${styles.circle} pressable`}
      data-round="ok"
      data-busy={busy || undefined}
      aria-label={photo.url ? 'Your photo. Change or remove it' : 'Add a photo'}
      onClick={() => (photo.url ? setSheet(true) : fileRef.current?.click())}
      data-testid="you-circle"
    >
      {photo.url ? (
        <img className={styles.photo} src={photo.url} alt="" draggable={false} data-testid="you-photo" />
      ) : (
        <span className={styles.letter} aria-hidden="true" data-testid="you-monogram">
          {letter}
        </span>
      )}
    </button>
  ) : undefined;

  return (
    <>
      {/* No name: the TopBar exactly as before YOU1 (no one line flag, nothing above). */}
      <TopBar title={displayName(name)} giant oneLine={!!cleanName(name)} above={circle}>
        {/* PLAN 5.2: the level and XP, one line under the name. */}
        <YouLevel />
      </TopBar>
      <FilePicker ref={fileRef} accept="image/*" onFile={(f) => void pick(f)} testId="you-photo-file" />
      <Sheet open={sheet} onClose={() => setSheet(false)} label="Your photo">
        <div className={sheetStyles.body} data-testid="you-photo-sheet">
          <h2 className={sheetStyles.title}>Your photo</h2>
          <p className={sheetStyles.sub}>It stays on this phone and in your backups. It is never sent anywhere.</p>
          <Button
            variant="secondary"
            onClick={() => {
              setSheet(false);
              fileRef.current?.click();
            }}
            data-testid="you-photo-change"
          >
            Choose another photo
          </Button>
          <Button variant="destructive" onClick={() => void remove()} data-testid="you-photo-remove">
            Remove photo
          </Button>
        </div>
      </Sheet>
    </>
  );
}
