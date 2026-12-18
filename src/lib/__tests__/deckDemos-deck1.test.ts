// PLAN DECK1 (D): every deck card shows its own demo where an honest one exists. A usable candidate
// shows its own pair from public/exc/<id>/ (never another exercise's); Rabah's hidden demos stay hidden.
// DECK_DEMOS_OUT=<file> writes the per ladder table (cards with a demo, before and after).
import { writeFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import demoHidden from '../../data/demoHidden.json';
import { demoFor, infoForExercise } from '../../data/exerciseInfo';
import { DECK_SWAP_DATA, SWAP_DATA } from '../../data/patterns';
import { setDeckCandidates } from '../../data/candidateGate';
import { PATTERNS, workoutIdOf, type Pattern, type SwapData } from '../swap';
import { setUsableCandidates } from './deckCandidatesFixture';

const ORDER: Pattern[] = ['horizontal pull', 'vertical pull', 'rear delt', 'biceps', 'lunge', 'core', 'hinge', 'chest isolation'];
const ladderIds = (data: SwapData, p: Pattern) => [...new Set(data.patterns[p].candidates.map(workoutIdOf))];
const count = (data: SwapData, p: Pattern) => {
  const ids = ladderIds(data, p);
  return { cards: ids.length, demos: ids.filter((id) => demoFor(id) !== null).length };
};

afterEach(() => setDeckCandidates([]));

describe('DECK1 (D): demos on deck cards', () => {
  it('a usable candidate card shows its own photo pair, never another exercise', async () => {
    const before = new Set(PATTERNS.flatMap((p) => ladderIds(SWAP_DATA, p)));
    await setUsableCandidates();
    const added = PATTERNS.flatMap((p) => ladderIds(DECK_SWAP_DATA, p)).filter((id) => !before.has(id));
    expect(added.length).toBeGreaterThan(0);
    for (const id of added) {
      const demo = demoFor(id);
      expect(demo, id).not.toBeNull();
      for (const path of [...demo!.webp, ...demo!.jpg]) expect(path.startsWith(`exc/${id}/`), path).toBe(true);
      // Its own muscles too, or none (never a guess).
      expect(infoForExercise(id).muscles?.primary.length ?? 0).toBeGreaterThan(0);
    }
  });
  it("Rabah's hidden demos stay hidden with the candidates set", async () => {
    await setUsableCandidates();
    for (const id of (demoHidden as { hidden: string[] }).hidden) expect(demoFor(id), id).toBeNull();
  });
  it('writes the per ladder demo table when asked', async () => {
    const before = Object.fromEntries(PATTERNS.map((p) => [p, count(SWAP_DATA, p)]));
    await setUsableCandidates();
    const after = Object.fromEntries(PATTERNS.map((p) => [p, count(DECK_SWAP_DATA, p)]));
    for (const p of PATTERNS) expect(after[p]!.demos).toBeGreaterThanOrEqual(before[p]!.demos);
    const out = process.env.DECK_DEMOS_OUT;
    if (!out) return;
    const rows = [...ORDER, ...PATTERNS.filter((p) => !ORDER.includes(p))].map((p) => `| ${p} | ${before[p]!.demos} of ${before[p]!.cards} | ${after[p]!.demos} of ${after[p]!.cards} |`);
    writeFileSync(out, ['| Ladder | Cards with a demo before | After (usable candidates join) |', '| --- | ---: | ---: |', ...rows, ''].join('\n'));
  });
});
