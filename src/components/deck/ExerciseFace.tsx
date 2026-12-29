import type { ReactNode } from 'react';
import type { DemoImages } from '../../lib/exerciseInfo';
import { useDemoPhotos } from '../../hooks/usePhotos';
import { CheckIcon, InfoIcon, SwapIcon } from '../../ui/icons';
import { Picture } from '../exercise/DemoPicture';
import { DeckCues, DeckPhoto } from './DeckFace';
import styles from './Deck.module.css';
import own from './Curate.module.css';

// One exercise on a deck card (PLAN 3.5f, shared by Quick, the plan day preview, the intake and
// Replace): the moving demo, then three things only: the name, sets x reps, and one why line that
// is always a fact from data/coach-facts.json. Everything else sits behind the info button.

type Props = {
  demo: DemoImages | null;
  name: string;
  /** "3 x 8 to 12 reps"; none on cards that are not a prescription (the intake). */
  sets?: string;
  /** The curated why line, and the id of the fact it is. */
  why: string;
  fact?: string;
  /** "2 of 6": read out as the card's first line, never drawn (the deck's bar shows it). */
  position?: string;
  /** The card under the top one: no ids, no info button. */
  under?: boolean;
  onInfo?: () => void;
  /** PLAN Q8: the drag cues' icons (default: Keep's check and Swap's arrows; the builder's are Add and Skip). PLAN Q4: `remove`, the up cue (Quick's curate deck). */
  cues?: { keep?: ReactNode; swap?: ReactNode; remove?: ReactNode };
};

export function ExerciseFace({ demo, name, sets, why, fact, position, under, onInfo, cues }: Props) {
  return (
    <>
      {/* No sure demo: the honest words, never another exercise's photo (SPEC 4.3). */}
      <DeckPhoto demo={demo} {...(demo ? {} : { none: 'No demo for this one yet' })} />
      <DeckCues keep={cues?.keep ?? <CheckIcon width={26} height={26} strokeWidth={3} />} swap={cues?.swap ?? <SwapIcon width={24} height={24} strokeWidth={2.4} />} {...(cues?.remove ? { remove: cues.remove } : {})} />
      <div className={`${styles.cardBody} ${own.face}`}>
        {position && <p className={own.srOnly}>{position}</p>}
        <div className={own.faceTop}>
          <h2 className={styles.cardName} data-testid={under ? undefined : 'deck-name'}>
            {name}
          </h2>
          {onInfo && !under && (
            <button type="button" className={`${own.info} pressable`} aria-label={`More about ${name}`} data-testid="deck-info" onClick={onInfo}>
              <InfoIcon width={22} height={22} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
          {/* PLAN 3.5w: the card underneath keeps the button's room, so its name sits on the same lines when it comes up. */}
          {onInfo && under && <span className={own.info} aria-hidden="true" />}
        </div>
        {sets && (
          <p className={`${styles.cardSets} num`} data-testid={under ? undefined : 'deck-sets'}>
            {sets}
          </p>
        )}
        <p className={styles.cardWhy} data-testid={under ? undefined : 'deck-why'} data-fact={fact}>
          {why}
        </p>
      </div>
    </>
  );
}

/** The start photo of a demo, still (the "Show me 6" tiles); the honest gap when there is none to show. */
export function DemoStill({ demo }: { demo: DemoImages | null }) {
  const photos = useDemoPhotos(demo);
  const shown = photos.kind === 'net' || (photos.kind === 'cache' && !!photos.urls[0]);
  return <span className={own.still}>{demo && shown ? <Picture demo={demo} i={0} photos={photos} alt="" lazy={false} className={own.stillPhoto ?? ''} /> : <span className={own.stillOff}>No photo</span>}</span>;
}
