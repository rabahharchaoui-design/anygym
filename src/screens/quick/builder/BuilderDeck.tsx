import { useState } from 'react';
import { BackButton } from '../../../ui/BackButton';
import { BottomCTA } from '../../../ui/BottomCTA';
import { PlusIcon, UndoIcon, XIcon } from '../../../ui/icons';
import { SwipeDeck, type Decision } from '../../../components/deck/SwipeDeck';
import { DeckButtons } from '../../../components/deck/DeckButtons';
import type { QuickBuilder } from '../../../hooks/useQuickBuilder';
import { overLine } from '../../../lib/quickBuilder';
import { itemLine } from '../DeckCard';
import { BuilderCard } from './BuilderCard';
import { TimeMeter } from './TimeMeter';
import quick from '../Quick.module.css';
import styles from './Builder.module.css';

// PLAN Q8, the swipe builder's deck (SPEC 20.3 addendum): the time meter and coverage map on top,
// one exercise at a time (right or Add puts it in, left or Skip leaves it out), after an Add one
// suggested next move marked Up next (Add takes it, Skip goes back to the deck), Start once one move is
// in (the main button when the minutes are full), Undo, and "Search the list" to the search picker.
// The deck runs in its builder mode (deckMode.ts): no Swap, no hold, an edge dead zone.

/** The over line's id: VoiceOver reads it with the grey Start and Search (TF1 review a). */
const OVER_ID = 'builder-over-line';

type Props = { b: QuickBuilder; budget: number; reduced: boolean; error: string; onBack: () => void; onSearch: () => void; onStart: () => void };

export function BuilderDeck({ b, budget, reduced, error, onBack, onSearch, onStart }: Props) {
  const [fling, setFling] = useState<{ kind: Decision; n: number } | null>(null);
  const v = b.view;
  if (!v) return null;
  // TF1: a shorter time after picking. Start and Search wait, with the reason, until Undo or more time.
  const over = v.start === 'over';
  const s = v.suggestion;
  const top = s?.card ?? v.current;
  const bump = (kind: Decision) => setFling((f) => ({ kind, n: (f?.n ?? 0) + 1 }));
  const line = s ? null : (b.pool?.easyLine ?? (v.kept.length ? null : 'Right adds it, left skips it.'));
  return (
    <div className={`${quick.screen} ${styles.deckStage}`} data-stage="deck" data-builder="" data-testid="builder-deck">
      <header className={quick.deckHead}>
        <BackButton label="Back to how long" onPress={onBack} />
        <div className={quick.deckHeadText}>
          <h1 className={quick.deckTitle}>Build your own</h1>
        </div>
        <button type="button" className={`${styles.search} pressable`} onClick={onSearch} disabled={over} aria-describedby={over ? OVER_ID : undefined} data-testid="builder-search">
          Search the list
        </button>
      </header>
      <TimeMeter minutes={v.minutes} budget={budget} share={v.share} meta={v.meta} coverage={b.coverage} />
      <div className={styles.line} aria-live="polite" data-testid="builder-line">
        {over ? (
          <span className={styles.lineText} role="status" id={OVER_ID} data-testid="builder-over">{overLine(v.over, budget)}</span>
        ) : s ? (
          <span className={styles.upNext} data-testid="up-next">
            <span className={styles.mark} aria-hidden="true" />
            Up next
          </span>
        ) : (
          <span className={styles.lineText}>{line}</span>
        )}
        {b.canUndo && (
          <button type="button" className={`${styles.undo} pressable`} onClick={b.undo} data-testid="builder-undo">
            <UndoIcon width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
            Undo
          </button>
        )}
      </div>
      {top ? (
        <>
          <SwipeDeck
            mode="builder"
            items={[top.item]}
            index={0}
            canSwap
            reduced={reduced}
            fling={fling}
            onDecide={(d) => (d === 'keep' ? b.add() : b.skip())}
            onNothingToSwap={() => {}}
            label={(it) => `${s ? 'Up next. ' : ''}${it.name}. ${itemLine(it)}. ${s ? s.reason : it.why}`}
            renderCard={(it) => <BuilderCard item={it} {...(s ? { reason: s.reason } : {})} />}
          />
          <DeckButtons
            mode="builder"
            left={{ kind: 'swap', testId: 'builder-skip', onClick: () => bump('swap'), icon: <XIcon width={22} height={22} strokeWidth={2.4} aria-hidden="true" />, label: <span>Skip</span> }}
            right={{ kind: 'keep', testId: 'builder-add', onClick: () => bump('keep'), icon: <PlusIcon width={22} height={22} strokeWidth={2.6} aria-hidden="true" />, label: <span>Add</span> }}
          />
        </>
      ) : (
        <section className={styles.end} data-testid="builder-end" data-ended={v.ended ?? ''}>
          <h2 className={styles.endTitle}>{v.ended === 'time' ? `Nothing else fits in ${budget} min` : 'That was every move here'}</h2>
          <p className={styles.endText}>{over ? null : v.kept.length ? 'Start with what you added, or search the list for something else.' : 'Search the list to pick from every exercise.'}</p>
        </section>
      )}
      <BottomCTA
        className={`${quick.cta} ${v.start === 'hidden' ? styles.away : ''}`}
        onPress={onStart}
        variant={v.start === 'full' ? 'primary' : 'secondary'}
        disabled={v.start === 'hidden' || over}
        {...(over ? { describedBy: OVER_ID } : {})}
        testId="builder-start"
        commit
        above={error ? <p className={quick.error} role="status">{error}</p> : null}
      >
        Start workout
      </BottomCTA>
    </div>
  );
}
