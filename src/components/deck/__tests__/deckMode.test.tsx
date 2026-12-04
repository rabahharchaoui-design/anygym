import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { deckRules, EDGE_DEAD_ZONE } from '../deckMode';
import { SwipeDeck } from '../SwipeDeck';
import { DeckButtons, type DeckButton } from '../DeckButtons';

// PLAN Q8: the deck's explicit mode. The curate mode (the default) must hand back exactly what the
// screen passed, so Quick's curate deck, the preview, the intake and the owner review never change.

type It = { id: string };
const A: It = { id: 'a' };
const B: It = { id: 'b' };
const C: It = { id: 'c' };

describe('deckRules', () => {
  it('curate passes every value through untouched, with no dead zone', () => {
    for (const canSwap of [true, false])
      for (const hold of [true, false])
        for (const swapIn of [undefined, null, C]) {
          const r = deckRules<It>('curate', { canSwap, hold, ...(swapIn !== undefined ? { swapIn } : {}) });
          expect(r).toEqual({ canLeft: canSwap, swapIn, hold, deadZone: 0 });
        }
  });

  it('builder: left always decides (Skip), no hold, no swap preview, an edge dead zone', () => {
    for (const canSwap of [true, false])
      for (const hold of [true, false]) expect(deckRules<It>('builder', { canSwap, hold, swapIn: null })).toEqual({ canLeft: true, swapIn: undefined, hold: false, deadZone: EDGE_DEAD_ZONE });
    // Wider than the app's own back swipe strip (20 px).
    expect(EDGE_DEAD_ZONE).toBeGreaterThan(20);
  });
});

const base = { items: [A, B], index: 0, reduced: false, onDecide: () => {}, onNothingToSwap: () => {}, fling: null, renderCard: (i: It) => <span>{`card ${i.id}`}</span>, label: (i: It) => i.id };

describe('SwipeDeck by mode', () => {
  it('the default mode is the curate deck as before: the hold ring, the swap preview or "Nothing else to swap"', () => {
    const plain = renderToStaticMarkup(<SwipeDeck {...base} canSwap onNever={() => {}} />);
    expect(plain).toBe(renderToStaticMarkup(<SwipeDeck {...base} canSwap onNever={() => {}} mode="curate" />));
    expect(plain).toContain('Never show');
    expect(plain).not.toContain('data-mode');
    const none = renderToStaticMarkup(<SwipeDeck {...base} canSwap={false} onNever={() => {}} />);
    expect(none).toContain('Nothing else to swap');
    expect(none).toContain('data-split="true"');
    const swap = renderToStaticMarkup(<SwipeDeck {...base} canSwap swapIn={C} />);
    expect(swap).toContain('card c');
    expect(swap).not.toContain('Never show');
  });

  it('builder: no hold ring even with onNever, no swap preview, the next card under the top one', () => {
    const html = renderToStaticMarkup(<SwipeDeck {...base} canSwap={false} swapIn={C} onNever={() => {}} mode="builder" />);
    expect(html).toContain('data-mode="builder"');
    expect(html).not.toContain('Never show');
    expect(html).not.toContain('Nothing else to swap');
    expect(html).not.toContain('card c');
    expect(html).not.toContain('data-split');
    expect(html).toContain('card b');
  });
});

const btn = (kind: DeckButton['kind'], testId: string): DeckButton => ({ kind, testId, label: testId, icon: null, onClick: () => {} });

describe('DeckButtons by mode', () => {
  it('the default draws the round curate buttons with an optional middle one, as before', () => {
    const three = renderToStaticMarkup(<DeckButtons left={btn('swap', 'deck-swap')} middle={btn('other', 'deck-never')} right={btn('keep', 'deck-keep')} />);
    expect(three).toBe(renderToStaticMarkup(<DeckButtons mode="curate" left={btn('swap', 'deck-swap')} middle={btn('other', 'deck-never')} right={btn('keep', 'deck-keep')} />));
    expect(three.match(/<button/g)).toHaveLength(3);
    expect(three).toContain('data-three');
    expect(three).not.toContain('data-mode');
  });

  it('builder: exactly Skip and Add, flat, marked as the builder', () => {
    const html = renderToStaticMarkup(<DeckButtons mode="builder" left={btn('swap', 'builder-skip')} right={btn('keep', 'builder-add')} />);
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html).toContain('data-mode="builder"');
    expect(html.indexOf('builder-skip')).toBeLessThan(html.indexOf('builder-add'));
  });
});
