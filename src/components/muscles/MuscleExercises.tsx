import { useMemo, useRef, useState } from 'react';
import { photoCacheLost, usePhotos } from '../../hooks/usePhotos';
import { REGION_NAMES, type Region } from '../../lib/bodyArt';
import { cap } from '../../lib/words';
import { exercisesLinkText } from '../../lib/muscleExercises';
import { exerciseCount, exercisesForMuscle, type MuscleExerciseRow } from '../../data/muscleExercises';
import { assetUrl, infoForCatalog } from '../../data/exerciseInfo';
import { usePlanCatalogIds } from '../../hooks/usePlanCatalogIds';
import { Sheet, SheetFooter } from '../../ui/Sheet';
import { Button } from '../../ui/Button';
import { ChevronRight, ICON_STROKE } from '../../ui/icons';
import { ExerciseSheet } from '../exercise/ExerciseSheet';
import { Thumb as Tile } from '../../screens/workout/Thumb';
import styles from './MuscleExercises.module.css';

// PLAN 2.2c: a tapped muscle lists the catalog exercises that work it as primary, each opening its
// exercise sheet on top (nested sheets, SPEC 23.1). Only catalog data, never an invented exercise.

/** The tapped shape's name: the exercise's own word for it when it has one (tappedRegionLabel, PLAN 4.6a 5, H1). */
const shapeName = (region: Region, label: string | null): string => (label ? cap(label) : REGION_NAMES[region]);

/** "12 exercises ›" beside the tapped muscle's name. `label`: the exercise's own word for the shape. */
export function MuscleExercisesLink({ region, label = null, onOpen }: { region: Region; label?: string | null; onOpen: (r: Region) => void }) {
  const n = exerciseCount(region, label);
  const name = shapeName(region, label);
  return (
    <button
      type="button"
      className={`${styles.link} pressable`}
      data-testid="muscle-exercises-link"
      aria-label={n === 0 ? `Exercises for ${name}` : `${exercisesLinkText(n)} for ${name}`}
      onClick={(e) => {
        e.stopPropagation(); // never reaches the stage, which would clear the pick
        onOpen(region);
      }}
    >
      {exercisesLinkText(n)}
      <ChevronRight className={styles.linkChevron} strokeWidth={ICON_STROKE} aria-hidden="true" />
    </button>
  );
}

function Thumb({ row }: { row: MuscleExerciseRow }) {
  const frames = useMemo(() => (row.thumb ? [[assetUrl(row.thumb.webp), assetUrl(row.thumb.jpg)]] : null), [row.thumb]);
  // Offline, only a photo the phone kept is drawn (gate s2: a failed load logs an error in WebKit).
  const photos = usePhotos(frames);
  // No sure photo: the day list's icon tile (the equipment, or initials), never an empty square (gate P6).
  const tile = <Tile name={row.name} loadType={row.tile === 'any' ? undefined : row.tile} neutral size="hero" />;
  if (!row.thumb) return <span className={styles.tileWrap} data-testid="muscle-exercise-nothumb">{tile}</span>;
  if (photos.kind !== 'net') {
    const url = photos.kind === 'cache' ? photos.urls[0] : null;
    return url ? (
      <picture className={styles.thumb} aria-hidden="true">
        <img src={url} alt="" width={56} height={56} decoding="async" draggable={false} onError={() => photoCacheLost(url)} />
      </picture>
    ) : (
      <span className={styles.tileWrap}>{tile}</span>
    );
  }
  return (
    <picture className={styles.thumb} aria-hidden="true">
      <source type="image/webp" srcSet={assetUrl(row.thumb.webp)} />
      <img src={assetUrl(row.thumb.jpg)} alt="" width={56} height={56} loading="lazy" decoding="async" draggable={false} />
    </picture>
  );
}

/**
 * The list sheet for one muscle, and the exercise sheet a row opens. `region` null: closed. Back on
 * the exercise sheet returns here; Close here returns to the screen underneath. `label`: the
 * exercise's own word for the shape (front delts after a bench press), which also narrows the list.
 */
export function MuscleExercisesSheet({ region, label = null, onClose }: { region: Region | null; label?: string | null; onClose: () => void }) {
  const planIds = usePlanCatalogIds();
  const [ex, setEx] = useState<{ row: MuscleExerciseRow; open: boolean } | null>(null);
  // The last muscle shown, so the sheet keeps its words while it slides away.
  const last = useRef<{ region: Region; label: string | null } | null>(region ? { region, label } : null);
  if (region) last.current = { region, label };
  // No sheet (and no portal) until a muscle's list is first opened.
  if (!last.current) return null;
  const { region: shown, label: own } = last.current;
  const rows = exercisesForMuscle(shown, planIds, own);
  const title = shapeName(shown, own);
  const closeEx = () => setEx((e) => (e ? { ...e, open: false } : e));
  return (
    <>
      {/* Close sits in the pinned footer (PLAN 2.0k, ui-2.2c #3): never scrolled away under the list. */}
      <Sheet open={region !== null} onClose={onClose} label={`${title} exercises`} scroll footer>
        <div className={styles.body} data-testid="muscle-exercises" data-region={shown}>
          <header className={styles.head}>
            <h2 className={styles.title}>{title}</h2>
            {rows.length > 0 && <p className={styles.sub}>Exercises where it does the main work</p>}
          </header>
          {rows.length > 0 ? (
            <ul className={styles.list} aria-label={`Exercises for ${title}`}>
              {rows.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    className={`${styles.row} pressable`}
                    data-testid="muscle-exercise"
                    data-id={row.id}
                    onClick={() => setEx({ row, open: true })}
                  >
                    <Thumb row={row} />
                    <span className={styles.words}>
                      <span className={styles.name}>{row.name}</span>
                      {(row.also || row.inPlan) && (
                        <span className={styles.also} data-truncate-ok>
                          {row.inPlan && <span className={styles.plan}>In your plan</span>}
                          {row.inPlan && row.also && <span aria-hidden="true"> · </span>}
                          {row.also}
                        </span>
                      )}
                    </span>
                    <ChevronRight className={styles.chevron} strokeWidth={ICON_STROKE} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.empty} data-testid="muscle-exercises-empty">
              No exercises for this muscle yet
            </p>
          )}
          <SheetFooter>
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </SheetFooter>
        </div>
      </Sheet>
      {ex && (
        <ExerciseSheet
          open={ex.open}
          onClose={closeEx}
          name={ex.row.name}
          info={infoForCatalog(ex.row.id)}
          back={{ label: `Back to ${title} exercises`, onPress: closeEx }}
        />
      )}
    </>
  );
}
