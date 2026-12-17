// Exercise info (Monolith board 03, PLAN M17; SPEC 20.0 over the look of 4.4): the name large, the
// muscles in one small line, the two demo frames side by side labelled Start and End, the catalog's
// numbered cues as rows, and "Back to workout" over the ice blue line. Each part shows only when the
// app is sure of it (SPEC 4.3); nothing sure at all is one honest empty state.
import { Suspense, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { FADE, SHEET_SPRING } from '../../ui/motion';
import { useSheetLayer } from '../../ui/useSheetLayer';
import { Button } from '../../ui/Button';
import { useNav } from '../../ui/nav';
import { EmptyState } from '../../ui/EmptyState';
import type { ExerciseInfo as Info } from '../../lib/exerciseInfo';
import { useDemoPhotos } from '../../hooks/usePhotos';
import { Picture } from './DemoPicture';
import { FormTips } from './FormTips';
import { DemoViewer } from './DemoViewer';
import { InfoMuscles } from './InfoMusclesLazy';
import styles from './ExerciseInfo.module.css';
import { useReducedMotionLive } from '../../ui/useReducedMotionLive';

type Props = {
  open: boolean;
  onClose: () => void;
  name: string;
  info: Info;
  /** PLAN 7.1: the exercise, for the quiet "History and records" row (left out: no row). */
  exerciseId?: string;
};

export function ExerciseInfo({ open, ...rest }: Props) {
  return createPortal(<AnimatePresence>{open && <Page key="info" {...rest} />}</AnimatePresence>, document.body);
}

function Page({ onClose, name, info, exerciseId }: Omit<Props, 'open'>) {
  const go = useNav();
  const reduce = useReducedMotionLive();
  const present = useIsPresent();
  const rootRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useSheetLayer(present, rootRef, closeRef, (root) => root.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }));

  const photos = useDemoPhotos(info.demo);
  /** The full screen demo (SPEC 4.4: a tap on a photo opens it, the photos loop there). */
  const [full, setFull] = useState(false);
  const demo = info.demo && photos.kind !== 'none' ? info.demo : null;
  // The catalog's own cues: a sure match, or a catalog exercise whose demo is hidden (its muscles and
  // cues are still the catalog's). A plan row with no sure match has only the plan's own note, which
  // the exercise screen already shows under the name: never repeated here as a form cue.
  const sure = info.match === 'exact' || info.match === 'variant';
  const tips = sure || info.muscles ? info.cues.slice(0, 3) : [];
  const note = sure ? info.variantNote : null;
  const nothing = !info.demo && !info.muscles && tips.length === 0 && !note;
  const last = demo ? demo.webp.length - 1 : 0;

  return (
    <motion.div
      ref={rootRef}
      className={styles.root}
      role="dialog"
      aria-modal="true"
      aria-label={`About ${name}`}
      data-testid="exercise-info"
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reduce ? 0 : 16, transition: FADE }}
      transition={reduce ? FADE : SHEET_SPRING}
      style={{ pointerEvents: present ? undefined : 'none' }}
    >
      <div className={styles.page}>
        <h2 className={styles.name} tabIndex={-1}>
          {name}
        </h2>
        {info.muscles && (
          <p className={styles.muscles} data-testid="info-muscles">
            {info.muscles.text}
          </p>
        )}
        {!info.demo && !nothing && (
          <p className={styles.extra} data-testid="demo-soon">
            Demo coming soon
          </p>
        )}
        {info.demo && !demo && photos.kind === 'none' && (
          <p className={styles.extra} data-testid="demo-soon">
            Photos show when you are back online
          </p>
        )}
        {demo && (
          <div className={styles.frames} data-testid="info-frames">
            {[0, last].map((i) => (
              <figure key={i} className={styles.frame}>
                <button type="button" className={`${styles.photo} pressable`} onClick={() => setFull(true)} aria-label={`Show ${name} full screen`}>
                  <Picture demo={demo} i={i} photos={photos} className={`${styles.picture}`} alt={`${name}, ${i === 0 ? 'start' : 'end'} position`} lazy={false} />
                </button>
                <figcaption className={styles.caption}>{i === 0 ? 'Start' : 'End'}</figcaption>
              </figure>
            ))}
          </div>
        )}
        {(tips.length > 0 || note) && (
          <div className={styles.cues}>
            <FormTips note={note} tips={tips} testId="info-cues" roomy />
          </div>
        )}
        {sure && info.watchOut && (
          <p className={styles.extra} data-testid="watch-out">
            <span className={styles.extraLabel}>Watch out</span> {info.watchOut}
          </p>
        )}
        {sure && info.goodFor && (
          <p className={styles.extra} data-testid="good-for">
            <span className={styles.extraLabel}>Good for</span> {info.goodFor}
          </p>
        )}
        {info.muscles && (
          <Suspense fallback={null}>
            <InfoMuscles data={info.muscles} />
          </Suspense>
        )}
        {exerciseId && (
          <div className={styles.historyRow}>
            <Button
              variant="link"
              data-testid="info-lift-history"
              onClick={() => {
                const back = window.location.hash.replace(/^#/, '') || '/';
                onClose();
                go(`/history/exercise/${encodeURIComponent(exerciseId)}`, { state: { back, backLabel: 'Back to workout', name } });
              }}
            >
              History and records
            </Button>
          </div>
        )}
        {nothing ? (
          <EmptyState title="No photos or steps yet" next="We only show form we're sure of." action={{ label: 'Back to workout', onPress: onClose }} />
        ) : (
          <div className={styles.action}>
            <Button variant="primary" block onClick={onClose} data-testid="info-back">
              Back to workout
            </Button>
          </div>
        )}
      </div>
      {demo && <DemoViewer open={full} onClose={() => setFull(false)} name={name} demo={demo} />}
    </motion.div>
  );
}
