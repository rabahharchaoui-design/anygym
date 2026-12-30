// PLAN 3.5b: Quick workout ideas, the diversity rule and the rotation: property tests over random gyms, intakes and histories (lib/quickStyles.ts, lib/quick.ts buildIdeas).
import { describe, expect, it, vi } from 'vitest';
import { QUICK_DEPS } from '../../data/quick';
import { PLANS } from '../../data/plans';
import { buildIdeas, buildStyleCards, needsEasy, planConcept, QUICK_MINUTES } from '../quick';
import { chooseBatch, diverse, STYLE_ORDER, type Pickable, type StyleId } from '../quickStyles';
import { rng, pick, some, FULL, NOW, randomGym, randomInput, randomHistory, expectDiverse, expectHonestCards } from './fixtures/quick-3.5b';
// PLAN 3.6u: a heavy test (slowest about 664 ms on a laptop; the GitHub runner is about six to eight times slower and
// one timed out at the 5 s default). An explicit limit sized for the runner, never a retry.
vi.setConfig({ testTimeout: 30_000 });

describe('the diversity rule (random gyms, intakes and histories)', () => {
  it('no two cards share more than half their primary muscles, More ideas included; every card honest', () => {
    const r = rng(35_000);
    let fourCards = 0;
    for (let n = 0; n < 160; n++) {
      const gym = randomGym(r);
      const base = randomInput(r, gym);
      const minutes = pick(r, QUICK_MINUTES);
      const h = randomHistory(r);
      const split = r() < 0.4 ? pick(r, PLANS) : null;
      const plan = split ? planConcept({ plan: split, dayIndex: Math.floor(r() * split.days.length), weekIndex: 0, minutes, gym, ...(base.easyOn ? { easyOn: base.easyOn } : {}) }, QUICK_DEPS) : null;
      const lastShown = some(r, ['plan', 'fresh', ...STYLE_ORDER], 0.4);
      const ideas = buildIdeas({ base, minutes, recent: h.recent, plan, lastTrained: h.lastTrained, now: NOW, done: h.done, lastShown }, QUICK_DEPS);
      const label = `case ${n} (${minutes} min)`;
      expect(ideas.cards.length).toBeLessThanOrEqual(4);
      expect(new Set(ideas.cards.map((c) => c.id)).size).toBe(ideas.cards.length);
      expectDiverse(ideas.cards, label);
      expectHonestCards(ideas.cards, gym, minutes, label);
      if (ideas.cards.length === 4) fourCards++;
      // Card 1 is the plan when there is one; card 2 is fresh only from logged sets.
      if (ideas.cards.some((c) => c.id === 'plan')) expect(ideas.cards[0]!.id).toBe('plan');
      if (!Object.keys(h.lastTrained).length && !h.recent.length) expect(ideas.cards.some((c) => c.id === 'fresh')).toBe(false);
      // More ideas: each one, in the place it takes, keeps every card diverse.
      expect(ideas.moreAt.length).toBe(ideas.more.length);
      ideas.more.forEach((alt, k) => {
        const at = ideas.moreAt[k]!;
        const swapped = [...ideas.cards];
        swapped.splice(at, 1, alt);
        expectDiverse(swapped, `${label} more ${alt.id}`);
        // Never in place of the plan, the fresh card or a beginner's Easy start.
        const out = ideas.cards[at];
        if (out) expect(['plan', 'fresh'].includes(out.id) || (needsEasy(base) && out.id === 'easy'), `${label} more replaces ${out.id}`).toBe(false);
        // 3.5b round 4 (M12): another style, or another body area of the style it replaces.
        expect(swapped.filter((c) => c.id === alt.id).length).toBe(1);
        if (out?.id === alt.id) expect(alt.variant).not.toBe(out.variant);
      });
      // A style done in the last 2 quick workouts never leads the styles while another is shown.
      const styleCards = ideas.cards.filter((c) => c.id !== 'plan' && c.id !== 'fresh');
      // 3.5b round 4 (B3): a beginner's Easy start leads even if it was done lately.
      if (!needsEasy(base) && styleCards.some((c) => !h.done.includes(c.id))) expect(h.done).not.toContain(styleCards[0]!.id);
      // Beginners and Go easy on: an Easy start whenever one can be built next to the plan and fresh.
      if (needsEasy(base) && buildStyleCards({ base, minutes, recent: [] }, QUICK_DEPS).has('easy') && !plan && !Object.keys(h.lastTrained).length && !h.recent.length)
        expect(ideas.cards.map((c) => c.id)).toContain('easy');
    }
    // Most random gyms still fill the screen with 4.
    expect(fourCards).toBeGreaterThan(20);
  });

  it('a full gym never shows two cards that are the same workout under two names (G: Upper and Upper body)', () => {
    for (const m of QUICK_MINUTES) {
      const cards = buildIdeas({ base: { goals: ['muscle'], experience: '1_2y', gym: FULL }, minutes: m, recent: [] }, QUICK_DEPS).cards;
      // 3.5b round 4 (M12): the rule compares each card's main muscles, so a full gym fills 4 at every chip.
      expect(cards.length).toBe(4);
      expect(new Set(cards.map((c) => c.title)).size).toBe(cards.length);
      expect(new Set(cards.map((c) => c.chip)).size).toBeGreaterThanOrEqual(2);
      expectDiverse(cards, `${m} min`);
    }
  });

  it('the rule itself: shared × 2 never over all the muscles of the two', () => {
    const set = (...xs: string[]) => new Set(xs);
    expect(diverse(set('chest', 'back', 'biceps', 'triceps', 'shoulders'), set('chest', 'back', 'biceps', 'triceps'))).toBe(false);
    expect(diverse(set('quads', 'chest', 'back', 'abs'), set('quads', 'glutes', 'lower back'))).toBe(true);
    expect(diverse(set('a', 'b'), set('b', 'c'))).toBe(true);
    expect(diverse(set('a', 'b'), set('a', 'b'))).toBe(false);
    // 3.5b round 2, the strict reading (Codex #2): a pump and an arms card sharing biceps and triceps, 2 of 3.
    expect(diverse(set('chest', 'biceps', 'triceps', 'front', 'rear'), set('biceps', 'triceps', 'abs'))).toBe(false);
    expect(diverse(set(), set('a'))).toBe(false);
  });
});

describe('the rotation', () => {
  /** An independent brute force: every pick of at most one variant per style. */
  function allBatches(styles: Map<StyleId, Pickable[]>, fixed: Pickable[], max: number): Pickable[][] {
    const out: Pickable[][] = [];
    const ids = [...styles.keys()];
    const rec = (i: number, cur: Pickable[]) => {
      if (i === ids.length || cur.length === max) {
        out.push([...cur]);
        return;
      }
      for (const v of styles.get(ids[i]!)!) if (cur.every((c) => diverse(c.primary, v.primary))) rec(i + 1, [...cur, v]);
      rec(i + 1, cur);
    };
    rec(0, fixed);
    return out;
  }
  const ALL = ['q', 'g', 'h', 'lb', 'c', 'ch', 'fd', 'bd', 'ub', 'bi', 'tr', 'ab'];

  it('random pools: as many cards as any diverse pick, never the same 4 twice in a row while another exists, done styles never lead, Easy start for beginners', () => {
    const r = rng(77);
    for (let n = 0; n < 400; n++) {
      const styles = new Map<StyleId, Pickable[]>();
      for (const id of STYLE_ORDER) {
        if (r() < 0.2) continue;
        const k = 1 + Math.floor(r() * 3);
        styles.set(id, Array.from({ length: k }, () => ({ id, primary: new Set(some(r, ALL, 0.3).concat(pick(r, ALL))) })));
      }
      const fixed: Pickable[] = [];
      const plan = r() < 0.4 ? { id: 'plan', primary: new Set(some(r, ALL, 0.4).concat('q')) } : null;
      if (plan) fixed.push(plan);
      const done: string[] = some(r, STYLE_ORDER, 0.3).slice(0, 2);
      const needEasy = r() < 0.3;
      let lastShown: string[] = some(r, ['plan', ...STYLE_ORDER], 0.5);
      for (let visit = 0; visit < 4; visit++) {
        const batch = chooseBatch({ plan, fresh: [], styles, done, lastShown, needEasy });
        const ids = batch.cards.map((c) => c.id);
        for (let i = 0; i < batch.cards.length; i++) for (let j = i + 1; j < batch.cards.length; j++) expect(diverse(batch.cards[i]!.primary, batch.cards[j]!.primary)).toBe(true);
        const every = allBatches(styles, fixed, 4);
        const withEasy = every.filter((b) => b.some((c) => c.id === 'easy'));
        const pool = needEasy && withEasy.length ? withEasy : every;
        const best = Math.max(...pool.map((b) => b.length));
        if (needEasy && withEasy.length) expect(ids).toContain('easy');
        const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));
        const others = pool.filter((b) => b.length === best && !same(b.map((c) => c.id), lastShown));
        // Never fewer cards than the rules allow; the same 4 again only when nothing else of as many exists.
        expect(batch.cards.length === best || (same(ids, lastShown) ? false : batch.cards.length === best)).toBe(true);
        if (others.length) expect(same(ids, lastShown), `case ${n} visit ${visit}`).toBe(false);
        const styleIds = ids.filter((id) => id !== 'plan');
        // 3.5b round 4 (B3): a beginner's Easy start leads even if it was done lately.
        if (!needEasy && styleIds.some((id) => !done.includes(id))) expect(done).not.toContain(styleIds[0]);
        lastShown = ids;
      }
    }
  });

  // 3.5d: at 30 (Arms and abs is a 15 and 30 card only, so at 45 the rotation has one style fewer).
  it('real data: visit after visit at a full gym, the 4 cards change and a done style never leads', () => {
    let lastShown: string[] = [];
    let done: string[] = [];
    for (let visit = 0; visit < 8; visit++) {
      const cards = buildIdeas({ base: { goals: ['muscle'], experience: '1_2y', gym: FULL }, minutes: 30, recent: [], lastShown, done }, QUICK_DEPS).cards;
      const ids = cards.map((c) => c.id);
      if (visit > 0) expect([...ids].sort()).not.toEqual([...lastShown].sort());
      expect(done).not.toContain(ids[0]);
      // The person does the second card.
      done = [ids[1]!, ...done].slice(0, 2);
      lastShown = ids;
    }
  });
});
