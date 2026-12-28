// PLAN YOU1: the You tab's header. The giant title is the first name ("You" when there is none) on
// one line, shrinking to fit. Above it, the one round shape here: a 56 pt circle with the photo, or
// the name's first letter in ice blue on graphite. No name and no photo: no circle, the header as it
// always was. Tapping the circle opens the phone's photo picker (a file input: no camera prompt);
// with a photo it opens a sheet to choose another or Remove (Undo in the toast, never a confirm).
import { useRef, useState } from 'react';
import { TopBar } from '../../ui/TopBar';
import { Sheet } from '../../ui/Sheet';
import { Button } from '../../ui/Button';
import { FilePicker } from '../../ui/FilePicker';
import type { ToastMessage } from '../../ui/Toast';
import { cleanName, displayName, monogram } from '../../lib/profileName';
import { PhotoError } from '../../lib/profilePhotoEncode';
import { isStorageFull } from '../../lib/storageFull';
import { choosePhoto, dropPhoto, putPhotoBack, type ProfilePhoto } from '../../hooks/useYou';
import { YouLevel } from './YouLevel';
import styles from './YouHeader.module.css';
// The sheet's words look like the Auto level up sheet's (one copy of that style).
import sheetStyles from './AutoLevelUp.module.css';

type Props = { name: string; photo: ProfilePhoto; toast: (make: (id: number) => ToastMessage) => void; /** Takes that toast away, if it is still the one showing. */ clearToast: (id: number) => void };

const FULL = 'Your phone is full, so the photo was not saved. Free some space and try again.';
const FAILED = 'Could not save the photo. Try again.';

export function YouHeader({ name, photo, toast, clearToast }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  // The toast offering to undo the last Remove: it goes once a new photo is saved.
  const undoOffer = useRef<number | null>(null);
  const letter = monogram(name);
  const round = photo.url || letter;

  const pick = async (file: File) => {
    setBusy(true);
    try {
      await choosePhoto(file);
      if (undoOffer.current !== null) clearToast(undoOffer.current);
    } catch (e) {
      toast((id) => ({ id, text: e instanceof PhotoError ? e.message : isStorageFull(e) ? FULL : FAILED }));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setSheet(false);
    try {
      const was = await dropPhoto();
      if (!was) return;
      const undo = () => void putPhotoBack(was).catch(() => toast((id) => ({ id, text: FAILED })));
      toast((id) => {
        undoOffer.current = id;
        return { id, text: 'Photo removed', action: { label: 'Undo', onPress: undo } };
      });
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
