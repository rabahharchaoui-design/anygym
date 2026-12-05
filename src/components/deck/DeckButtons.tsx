import type { ReactNode } from 'react';
import type { DeckMode } from './deckMode';
import styles from './Deck.module.css';
import own from './Curate.module.css';
import flat from './BuilderButtons.module.css';

// The round buttons under a swipe deck (PLAN 3.5a, shared since 3.5e): they mirror the swipe, left
// (glass) and right (accent), with an optional middle one. Fixed 56 pt, they never give way to the card.
// PLAN Q8: mode 'builder' (Quick's swipe builder): two flat Monolith buttons, Skip and Add, no middle
// one; the curate mode (the default) draws exactly what it always drew.

export type DeckButton = { label: ReactNode; icon: ReactNode; onClick: () => void; testId: string; kind: 'keep' | 'swap' | 'other'; note?: boolean; ariaLabel?: string };

type Props = { left: DeckButton; right: DeckButton; leaving?: boolean } & ({ mode?: 'curate'; middle?: DeckButton } | { mode: Extract<DeckMode, 'builder'>; middle?: never });

/** The buttons under the deck, mirroring the swipe: the left one (glass), an optional middle one, the right one (accent). */
export function DeckButtons({ left, middle, right, leaving, mode = 'curate' }: Props) {
  const builder = mode === 'builder';
  const one = (b: DeckButton) => (
    <button type="button" className={`${builder ? flat.button : styles.round} pressable`} data-kind={b.kind} data-note={b.note ? '' : undefined} onClick={b.onClick} data-testid={b.testId} aria-label={b.ariaLabel}>
      {b.icon}
      {b.label}
    </button>
  );
  if (builder)
    return (
      <div className={`${styles.deckButtons} ${flat.row}`} data-leaving={leaving || undefined} data-mode="builder">
        {one(left)}
        {one(right)}
      </div>
    );
  return (
    <div className={`${styles.deckButtons} ${middle ? own.three : ''}`} data-leaving={leaving || undefined} data-three={middle ? '' : undefined}>
      {one(left)}
      {middle && one(middle)}
      {one(right)}
    </div>
  );
}
