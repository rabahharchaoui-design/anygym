// PLAN HT1: the body of the exercise view's How to section (its own download, HowToSlot). One looping
// demo alternating the start and end frames (the shared DemoFrames loop; a tap opens the full screen
// viewer), up to 3 numbered cues, Watch out when the cue file has one, the muscle line, and More for
// the exercise info page (the muscle map and picker live only there). Only what the app is sure of
// (SPEC 4.3, lib/howTo.ts); nothing sure is one honest line. Reduce Motion: the start frame, still.
import { useMemo, useRef, useState } from 'react';
import type { ExerciseInfo as Info } from '../../lib/exerciseInfo';
import { muscleTag, startEnd, sureParts } from '../../lib/howTo';
import { useDemoPhotos } from '../../hooks/usePhotos';
import { useInView } from '../../hooks/useInView';
import { usePageVisible } from '../../hooks/usePageVisible';
import { DemoFrames } from '../../components/exercise/FormDemo';
import { DemoStage } from '../../components/exercise/DemoStage';
import { DemoViewer } from '../../components/exercise/DemoViewer';
import { FormTips } from '../../components/exercise/FormTips';
import { ExerciseInfo } from '../../components/exercise/ExerciseInfo';
import { Button } from '../../ui/Button';
import styles from './HowTo.module.css';

const scroller = (el: Element) => el.closest('main');

export default function HowTo({ name, info, exerciseId }: { name: string; info: Info; exerciseId: string }) {
  const { sure, tips, note, nothing } = sureParts(info);
  const tag = muscleTag(info);
  const pair = useMemo(() => (info.demo ? startEnd(info.demo) : null), [info.demo]);
  const photos = useDemoPhotos(pair);
  const box = useRef<HTMLDivElement>(null);
  // The loop runs only while the demo is on screen and the app is showing.
  const seen = useInView(box, !!pair, '0px', scroller);
  const shown = usePageVisible();
  const playing = seen && shown;
  const [full, setFull] = useState(false);
  const [more, setMore] = useState(false);

  if (nothing) {
    return (
      <p className={styles.honest} data-testid="howto-empty">
        No photos or steps for this one yet. We only show form we&apos;re sure of.
      </p>
    );
  }
  return (
    <div className={styles.body} data-testid="howto-body">
      {pair && photos.kind !== 'none' && (
        <div ref={box} className={styles.demo} data-testid="howto-demo" data-playing={playing || undefined}>
          <DemoStage className={styles.stage ?? ''} name={name} onOpen={() => setFull(true)}>
            <DemoFrames demo={pair} photos={photos} name={name} lazy={false} still={!playing} />
          </DemoStage>
        </div>
      )}
      {pair && photos.kind === 'none' && (
        <p className={styles.quiet} data-testid="howto-offline">
          Photos show when you are back online
        </p>
      )}
      {!pair && (
        <p className={styles.quiet} data-testid="howto-no-demo">
          Demo coming soon
        </p>
      )}
      {tag && (
        <p className={styles.tag} data-testid="howto-muscles">
          {tag}
        </p>
      )}
      {(tips.length > 0 || note) && <FormTips note={note} tips={tips} testId="howto-cues" />}
      {sure && info.watchOut && (
        <p className={styles.quiet} data-testid="howto-watch-out">
          <span className={styles.label}>Watch out</span> {info.watchOut}
        </p>
      )}
      <div className={styles.more}>
        <Button variant="link" onClick={() => setMore(true)} data-testid="howto-more" aria-label={`More about ${name}`}>
          More
        </Button>
      </div>
      {info.demo && <DemoViewer open={full} onClose={() => setFull(false)} name={name} demo={info.demo} />}
      <ExerciseInfo open={more} onClose={() => setMore(false)} name={name} info={info} exerciseId={exerciseId} />
    </div>
  );
}
