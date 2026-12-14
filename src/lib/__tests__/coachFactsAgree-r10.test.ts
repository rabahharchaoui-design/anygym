// R10 (6), no bad data: a coach line never says something about a muscle that the exercise sheet
// contradicts. The notes are generic sentences filled with names, so this test produces the notes the
// app can really show (every move's "about" card, every finish after a big lift, every swap within a
// pattern) and checks each claim against the sheet's own muscles (musclesForCatalog):
//   - a muscle the line says a move trains is on that move's sheet;
//   - "the {lift} trains less" / "does not reach" a muscle: that muscle is not a main muscle of the {lift}'s sheet;
//   - "same muscles" as {from}: both sheets list the same main muscles.
import { describe, expect, it } from 'vitest';
import { COACH_FACTS, factById, moveFactsOf } from '../../data/coachFacts';
import { PATTERN_FILE } from '../../data/patterns';
import { profileFor } from '../../data/order';
import { musclesForCatalog } from '../../data/muscles';
import { aboutNote, notesFor, roleAt, swapNote, type NoteItem } from '../coachFacts';
import { isCompound } from '../order';
import { PATTERNS } from '../swap';

/** Plain words a coach line uses for a muscle, and the sheet names that count as that muscle. */
const WORDS: [RegExp, string[]][] = [
  [/\bhamstrings\b|\bback of your (legs|thighs)\b/i, ['hamstrings']],
  [/\bquads\b|\bfront of your (legs|thighs)\b/i, ['quads']],
  [/\bglutes\b/i, ['glutes']],
  [/\blower back\b/i, ['lower back']],
  [/\bchest\b/i, ['chest', 'upper chest']],
  [/\btriceps\b/i, ['triceps']],
  [/\bbiceps\b/i, ['biceps']],
  [/\bcalves\b/i, ['calves']],
  [/\babs\b/i, ['abs']],
  [/\bfront of your shoulders\b/i, ['front delts']],
  [/\bside of your shoulders\b|\bshoulder width\b/i, ['side delts']],
  [/\bback of your shoulders\b/i, ['rear delts']],
  [/\bwidth of your back\b|\bwide muscles of your back\b/i, ['lats']],
  [/\bmiddle of your back\b/i, ['mid back']],
];
/** The muscles a text names: one list of acceptable sheet names per muscle named. */
const named = (text: string): string[][] => WORDS.filter(([re]) => re.test(text)).map(([, m]) => m);

type Sheet = { primary: string[]; all: string[] };
function sheetOf(id: string): Sheet | null {
  const m = musclesForCatalog(id);
  if (!m) return null;
  const [main = '', rest = ''] = m.text.toLowerCase().split(' · ');
  const primary = main.split(', ').filter(Boolean);
  return { primary, all: [...primary, ...rest.split(', ').filter(Boolean)] };
}

const CANDIDATES = PATTERNS.flatMap((p) => PATTERN_FILE.patterns[p].candidates.map((c) => ({ id: c.id, pattern: p })));
const sheets = new Map(CANDIDATES.map((c) => [c.id, sheetOf(c.id)] as const));

/** The card face's words that talk about the move itself (a sentence naming another move is a comparison, checked below). */
const selfPart = (line: string): string => line.replace(/,?\s*(which|that) the \{(lift|from)\}[^,]*/g, '').replace(/your \{lift\}[^,]*/g, '');
/** A claim that the other move ({lift}) works a muscle little or not at all. */
const LESS = /\{lift\}\s+(trains less|does not reach|misses|leaves out)/i;

function selfProblems(id: string, factId: string, line: string): string[] {
  const s = sheets.get(id);
  if (!s) return [];
  return named(selfPart(line))
    .filter((names) => !names.some((n) => s.all.includes(n)))
    .map((names) => `${factId} on ${id}: names ${names[0]}, the sheet lists ${s.all.join(', ')}`);
}

describe('coach facts agree with the exercise sheet (R10 6)', () => {
  it('every move the swap ladders hold has a sheet to check against', () => {
    expect(CANDIDATES.length).toBeGreaterThan(50);
    expect([...sheets.values()].filter(Boolean).length).toBe(CANDIDATES.length);
  });

  it("every move's about card names only muscles on its sheet", () => {
    const bad: string[] = [];
    for (const c of CANDIDATES) {
      const note = aboutNote(COACH_FACTS, profileFor(c.id), moveFactsOf(c.id));
      bad.push(...selfProblems(c.id, note.fact, factById(note.fact)!.line));
    }
    expect(bad).toEqual([]);
  });

  it('a finish after a big lift never says the lift trains less a muscle its sheet lists as a main muscle', () => {
    const bad: string[] = [];
    let finishes = 0;
    const compounds = CANDIDATES.filter((c) => isCompound(profileFor(c.id)));
    for (const a of compounds)
      for (const f of CANDIDATES) {
        if (f.id === a.id) continue;
        const items: NoteItem[] = [{ profile: profileFor(a.id) }, { profile: profileFor(f.id) }];
        if (roleAt(items, 1).role !== 'finish') continue;
        finishes++;
        const note = notesFor(COACH_FACTS, items)[1]!;
        const line = factById(note.fact)!.line;
        bad.push(...selfProblems(f.id, note.fact, line));
        // "Works the back of your legs, which the {lift} trains less": the muscle the line names is the one claimed.
        if (!LESS.test(line)) continue;
        const lift = sheets.get(a.id)!;
        for (const names of named(line)) if (names.some((n) => lift.primary.includes(n))) bad.push(`${note.fact}: ${f.id} after ${a.id} says the lift trains ${names[0]} less, its sheet says main muscle ${lift.primary.join(', ')}`);
      }
    expect(finishes).toBeGreaterThan(20);
    expect([...new Set(bad)]).toEqual([]);
  });

  it('a swap card says "same muscles" only when both sheets list the same main muscles', () => {
    const bad: string[] = [];
    for (const p of PATTERNS) {
      const pool = CANDIDATES.filter((c) => c.pattern === p);
      for (const from of pool)
        for (const to of pool) {
          if (from.id === to.id) continue;
          const note = swapNote(COACH_FACTS, profileFor(to.id), profileFor(from.id).name);
          if (!/same muscles/i.test(`${note.why} ${note.more}`)) continue;
          const a = sheets.get(from.id)!.primary.join(', ');
          const b = sheets.get(to.id)!.primary.join(', ');
          if (a !== b) bad.push(`${note.fact}: ${to.id} for ${from.id}: ${b} vs ${a}`);
        }
    }
    expect(bad).toEqual([]);
  });

  it('no fact claims the same muscles as another move, or that another move trains a muscle less, outside the checks above', () => {
    // A new role using {lift} or {from} this way must be added to the checks above first.
    const checked = new Set(['finish', 'swap', 'close']);
    for (const f of COACH_FACTS) {
      const text = `${f.line} ${f.more}`;
      if (/same muscles/i.test(text) || LESS.test(text)) expect(checked.has(f.role), f.id).toBe(true);
    }
  });
});
