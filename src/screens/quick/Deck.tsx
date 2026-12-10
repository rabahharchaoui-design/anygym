import { SwipeDeck, type Decision } from '../../components/deck/SwipeDeck';
import { DeckButtons as SharedButtons } from '../../components/deck/DeckButtons';
import type { QuickItem } from '../../lib/quick';
import { CheckIcon, NeverIcon, SwapIcon, XIcon } from '../../ui/icons';
import { Card, itemLine } from './DeckCard';
import own from '../../components/deck/Curate.module.css';

// Quick workout's curate deck (PLAN 3.5a, SPEC 20.3) on the shared swipe deck (components/deck):
// right keeps, left swaps, a hold hides ("Never show"). PLAN 3.5f: the card face keeps to the name,
// sets x reps and one why line; the rest is behind its info button. PLAN Q4: up removes (this workout
// only); the buttons mirror the swipes, Swap, Remove and Keep, and Hide (never show it again,
// remembered) is a quiet link under them; a press at the screen's left edge never moves a card.

export { LONG_PRESS_MS, type Decision } from '../../components/deck/SwipeDeck';
export { itemLine };

type Props = {
  items: readonly QuickItem[];
  index: number;
  /** Left swipe has something to put in (else the card shakes and Swap says so). */
  canSwap: boolean;
  reduced: boolean;
  onDecide: (d: Decision) => void;
  onFlyStart?: (d: Decision) => void;
  onNever: () => void;
  onNothingToSwap: () => void;
  onInfo: (item: QuickItem) => void;
  fling: { kind: Decision; n: number } | null;
  /** Round 3 (B3): the card a left puts in (null: nothing to swap), shown under a left drag. */
  swapIn: QuickItem | null;
  /** PLAN Q4: up removes the card from this workout (false on its last move: the card resists). */
  canRemove: boolean;
  onNothingToRemove: () => void;
};

export function Deck({ onNever, onInfo, ...rest }: Props) {
  return (
    <SwipeDeck
      {...rest}
      onNever={onNever}
      edge
      wrapClass={own.roomy}
      label={(top) => `${top.name}. ${itemLine(top)}. ${top.why}`}
      renderCard={(item, at) => <Card item={item} position={at.position} of={at.of} under={at.under} onInfo={() => onInfo(item)} />}
    />
  );
}

type ButtonsProps = { onSwap: () => void; onRemove: () => void; onKeep: () => void; onNever: () => void; swapNote?: string | null; removeNote?: string | null; leaving?: boolean };

/** Under the deck, mirroring the swipes: Swap (glass, left), Remove (up), Keep (accent, right); then Hide, a quiet link. */
export function DeckButtons({ onSwap, onRemove, onKeep, onNever, swapNote, removeNote, leaving }: ButtonsProps) {
  return (
    <>
      <SharedButtons
        leaving={leaving}
        left={{
          kind: 'swap',
          testId: 'deck-swap',
          onClick: onSwap,
          note: !!swapNote,
          icon: <SwapIcon width={20} height={20} strokeWidth={2.2} aria-hidden="true" />,
          // Nothing else fits: the button itself says so for a moment (round 2, B2), no toast.
          label: (
            <span aria-live="polite" data-testid="swap-label">
              {swapNote ?? 'Swap'}
            </span>
          ),
        }}
        middle={{
          kind: 'other',
          testId: 'deck-remove',
          onClick: onRemove,
          note: !!removeNote,
          ariaLabel: removeNote ?? 'Remove from this workout',
          icon: <XIcon width={20} height={20} strokeWidth={2.4} aria-hidden="true" />,
          // The workout's last move: the button itself says it stays for a moment (as Swap does).
          label: (
            <span aria-live="polite" data-testid="remove-label">
              {removeNote ?? 'Remove'}
            </span>
          ),
        }}
        right={{ kind: 'keep', testId: 'deck-keep', onClick: onKeep, icon: <CheckIcon width={20} height={20} strokeWidth={2.8} aria-hidden="true" />, label: <span>Keep</span> }}
      />
      {/* Hide is remembered (never shown again), unlike the three above: its own words, out of the swipe row. */}
      <button type="button" className={`${own.hideLink} pressable`} data-testid="deck-never" data-leaving={leaving || undefined} onClick={onNever}>
        <NeverIcon width={16} height={16} strokeWidth={2} aria-hidden="true" />
        Never show me this
      </button>
    </>
  );
}
