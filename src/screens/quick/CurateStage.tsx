import { useRef, useState } from 'react';
import { BackButton } from '../../ui/BackButton';
import { useBackStep } from '../../ui/backStep';
import { useFaceRoom } from './useFaceRoom';
import { BottomCTA } from '../../ui/BottomCTA';
import { UndoIcon } from '../../ui/icons';
import { demoFor } from '../../data/exerciseInfo';
import { conceptMinutes, metaLine, warmUpLine, type QuickItem } from '../../lib/quick';
import { stretchBlockLabel } from '../../lib/plan/focusWords';
import { detailRows } from '../../lib/quickNotes';
import { FactSheet, HideAskSheet, SixSheet, type Fact } from '../../components/deck/CurateSheets';
import curate from '../../components/deck/Curate.module.css';
import { Deck, DeckButtons, itemLine, type Decision } from './Deck';
import type { useDeck } from './useDeck';
import { ReviewList } from './ReviewList';
import { useCtaRoom } from './useCtaRoom';
import { DeckMap } from './DeckMap';
import { useFadeOnChange } from './quickMoments';
import { Odometer } from '../../ui/Odometer';
import type { Review } from './useReview';
import styles from './Quick.module.css';

// "Curate it" (PLAN 3.5a, SPEC 20.3; 3.5f): the deck of the chosen workout, or of today's plan day
// (Preview), one exercise per card. One line above the card (a hint, a notice with Undo, "Show me 6"
// or the honest end), Swap, Remove and Keep under it (PLAN Q4, the three swipes; Hide is the hold and
// the info sheet's last button), and Start pinned at the bottom. PLAN Q3b/Q3c: the
// deck is prebuilt, so Start is the Monolith primary action from the first card (no swipe needed);
// keeping and swapping are for people who want to tweak.

type Props = {
  deck: ReturnType<typeof useDeck>;
  reduced: boolean;
  error: string;
  onBack: () => void;
  onStart: () => void;
  /** Today's plan day, looked through before Start: its own title and Start words. */
  preview?: { title: string };
  /** PLAN Q5: the review list under the deck (never for a plan day: `review.on` is false). */
  review?: Review;
};

export function CurateStage({ deck, reduced, error, onBack, onStart, preview, review }: Props) {
  const { stage, notice, hint } = deck;
  const [fact, setFact] = useState<Fact | null>(null);
  const [upWorks, setUpWorks] = useState(false);
  // PLAN Q4: the edge swipe back goes where Back goes, the target rows (Preview's Back is Today's, as the shell's).
  useBackStep(preview ? null : onBack);
  // Q4 follow-up: the deck's minimum room holds the top card's name and sets line whole.
  const rootRef = useRef<HTMLDivElement>(null);
  useFaceRoom(rootRef, `${stage?.index}:${stage?.items[stage.index]?.id}`);
  const listed = !!review?.on && !preview;
  useCtaRoom(rootRef, listed);
  // PLAN Q6: the minutes total rolls to its new value (Odometer); under Reduce Motion it fades instead.
  const minutesRef = useRef<HTMLParagraphElement>(null);
  useFadeOnChange(minutesRef, review?.minutesLine ?? '', reduced);
  if (!stage) return null;
  const done = stage.index >= stage.items.length;
  const total = conceptMinutes({ items: stage.items, ...(stage.plan ? { plan: stage.plan } : {}) });
  // 3.5f round 3 (polish): one label for the action everywhere.
  const label = 'Start workout';
  // Each button flies the card as its swipe would (a tap while one flies is dropped: one card per tap).
  const fling = (kind: Decision) => deck.setFling((f) => ({ kind, n: (f?.n ?? 0) + 1 }));
  const info = (item: QuickItem) => setFact({ name: item.name, why: item.why, more: item.more ?? '', rows: [itemLine(item), ...detailRows(item, stage.items)] });
  const noticeRow = (
    <div className={styles.notice} data-testid="deck-hint" aria-live="polite">
      {notice ? (
        <>
          <span className={styles.noticeText}>{notice.text}</span>
          {notice.undo && (
            <button type="button" className={`${styles.undo} pressable`} onClick={notice.undo}>
              <UndoIcon width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
              Undo
            </button>
          )}
          {notice.retry && (
            <button type="button" className={`${styles.undo} pressable`} onClick={notice.retry} data-testid="deck-retry">
              Try again
            </button>
          )}
        </>
      ) : done ? null : deck.atEnd ? (
        <span className={styles.noticeText} data-testid="deck-end">
          {deck.endLine}
        </span>
      ) : deck.again ? (
        // DECK1 (C): the fresh options ran out; the next left brings back a skipped one.
        <span className={styles.noticeText} data-testid="deck-again">
          {deck.againLine}
        </span>
      ) : deck.sixOffered ? (
        <button type="button" className={`${curate.offer} pressable`} data-testid="show-six" onClick={() => deck.setSixOpen(true)}>
          Show me {deck.six.length}
        </button>
      ) : hint ? (
        // Dec 12: names only what works on this deck (up removes only where the page does not scroll).
        upWorks ? 'Right keeps it, left swaps it, up removes it.' : 'Right keeps it, left swaps it.'
      ) : (
        'Hold a card: never show it again.'
      )}
    </div>
  );
  return (
    <div ref={rootRef} className={styles.screen} data-stage={done ? 'ready' : 'deck'} data-preview={preview ? '' : undefined} data-review={listed || undefined} data-scroller>
      {/* PLAN Q5: the deck's part fills the screen above Start; the review list is under it. */}
      <div className={styles.deckPart} data-deck-part="">
      {/* One compact bar (round 2, B1, P14): the title never takes the card's room. */}
      <header className={styles.deckHead}>
        <BackButton label={preview ? 'Back to Today' : 'Back to the workouts'} onPress={onBack} />
        <div className={styles.deckHeadText}>
          <h1 className={styles.deckTitle} data-testid="deck-title">{done ? 'Ready to go' : (preview?.title ?? stage.concept.title)}</h1>
          <p className={`${styles.deckMeta} num`} data-testid="curate-meta">
            {metaLine(stage.items, total, !!stage.concept.stretchBlock)}
          </p>
        </div>
        {/* PLAN Q6: the workout's muscles over "2 of 6", filling as the deck opens (never on a plan day's Preview). */}
        {!done && (
          <div className={styles.deckSide}>
            {!preview && <DeckMap items={stage.items} reduced={reduced} />}
            <p className={`${styles.deckCount} num`} data-testid="deck-count" aria-hidden="true">
              {stage.index + 1} of {stage.items.length}
            </p>
          </div>
        )}
      </header>
      {done && notice ? noticeRow : null}
      {done && listed ? null : done ? (
        <ol aria-label="Ready to go" className={styles.ready} data-testid="ready-list" data-reduced={reduced || undefined}>
          {/* Round 3 (M8): Start opens with the plan's warm up; the list says so first. */}
          {stage.concept.warmUp && (
            <li className={styles.readyRow} data-warmup="" data-testid="ready-warmup">
              <span className={styles.readyName}>{warmUpLine(stage.concept.warmUp)}</span>
              <span className={`${styles.readySets} num`}>First</span>
            </li>
          )}
          {stage.items.map((it, i) => (
            <li key={it.slot + it.id} className={styles.readyRow} style={{ ['--i' as string]: i }}>
              <span className={styles.readyName}>{it.name}</span>
              <span className={`${styles.readySets} num`} data-testid="ready-sets">{itemLine(it)}</span>
            </li>
          ))}
          {/* PLAN 3.6g2: and ends with the stretch block; the list says so last. */}
          {stage.concept.stretchBlock && (
            <li className={styles.readyRow} data-warmup="" data-testid="ready-stretches">
              <span className={styles.readyName}>{stretchBlockLabel(stage.concept.stretchBlock.minutes)}</span>
              <span className={`${styles.readySets} num`}>Last</span>
            </li>
          )}
        </ol>
      ) : (
        <>
          {noticeRow}
          <Deck
            items={stage.items}
            index={stage.index}
            canSwap={deck.canSwap}
            swapIn={deck.incoming}
            reduced={reduced}
            fling={deck.fling}
            onDecide={deck.decide}
            onFlyStart={deck.flyStart}
            onNever={deck.never}
            onNothingToSwap={deck.nothingToSwap}
            canRemove={deck.canRemove}
            onNothingToRemove={deck.nothingToRemove}
            onUpChange={setUpWorks}
            onInfo={info}
          />
          <DeckButtons
            leaving={deck.leaving}
            swapNote={deck.swapNote}
            removeNote={deck.removeNote}
            onSwap={() => fling('swap')}
            onRemove={() => fling('remove')}
            onKeep={() => fling('keep')}
          />
        </>
      )}
      </div>
      {listed && review && <ReviewList review={review} done={done} />}
      {/* PLAN Q5: the lib's minutes, pinned just above Start (useCtaRoom), updated on every change. */}
      {listed && review && (
        <p ref={minutesRef} className={`${styles.ctaMinutes} num`} data-testid="review-minutes" data-pinned="" aria-live="polite">
          <Odometer value={review.minutesLine} />
        </p>
      )}
      <BottomCTA
        className={styles.cta}
        onPress={onStart}
        commit
        fit
        disabled={!stage.items.length}
        {...(!stage.items.length ? { disabledReason: 'Nothing left. Go back and pick another.' } : {})}
        testId="quick-start"
        above={error ? <p className={styles.error} role="status">{error}</p> : null}
      >
        {label}
      </BottomCTA>
      {/* PLAN Q4: Hide (remembered) is the hold and the info sheet's last button; the row under the deck is the three swipes'. */}
      <FactSheet
        fact={fact}
        onClose={() => setFact(null)}
        onHide={() => {
          setFact(null);
          deck.never();
        }}
      />
      <SixSheet open={deck.sixOpen && deck.six.length > 0} onClose={() => deck.setSixOpen(false)} options={deck.six.map((o) => ({ id: o.id, name: o.name, demo: demoFor(o.id) }))} onPick={(id) => deck.pickSix(deck.six.find((o) => o.id === id)!)} />
      <HideAskSheet name={deck.ask?.name ?? null} onAnswer={deck.answerAsk} />
    </div>
  );
}
