// PLAN DECK1 (A): which candidate moves (PLAN 3.5e) the swap and curate decks may offer without a
// per phone approval. G's rule (Dec 18): only a candidate whose automatic checks ALL agree:
//   pattern  the source's own category, force and mechanic agree with the movement pattern it is filed
//            under (a pull pattern is a source "pull", a compound slot a source "compound", strength only);
//   gear     exactly what the source's equipment field and the implement words of its name give, never
//            gear named, added or replaced by hand in the curation;
//   load     the load the source's equipment gives (never set by hand, never unknown);
//   muscles  the source's own primary muscles, never corrected by hand, the shoulder part by the SPEC 4.5
//            rules (never set by hand), with a sure primary region on the map;
//            "Abs" only when its own name or steps describe an abs movement (absEvidence);
//   photos   both of its own photos in public/exc/<id>/, seen on the contact sheet with no note, and not
//            on the pre check's "check carefully" list;
//   and it is not the same movement with the same implement as a catalog move.
// Anything else is held with its reasons, exactly as today. A phone's own Review decisions win both ways
// (approved stays in, Wrong or Fix stays out): see deckCandidateIds. Pure.
import type { EquipmentId } from '../../db/types';
import type { Pattern } from '../swap';
import { SHOULDER_NOT_SURE, nameWordGear, sourceGear } from './rules';
import type { CandidateRecord } from './types';
import type { CandidateReviewRow } from './review';

export type CandidateVerdict = { id: string; pattern: string; usable: true } | { id: string; pattern: string; usable: false; reasons: string[] };

/** A catalog move, for the duplicate check (its source equipment field and plain name). */
export type CatalogMove = { id: string; name: string; equipment: string | null };

export type UsableInput = {
  candidates: readonly CandidateRecord[];
  /** The pre check's "check carefully" ids and notes (data/candidate-precheck.json). */
  careful: ReadonlyMap<string, string>;
  /** Both photo files exist (exc/<id>/0.webp and 1.webp). */
  hasPhotos: (c: CandidateRecord) => boolean;
  catalog: readonly CatalogMove[];
};

const PUSH: readonly string[] = ['squat', 'lunge', 'horizontal push', 'vertical push', 'chest isolation', 'triceps', 'quads isolation', 'calves'];
const PULL: readonly string[] = ['hinge', 'horizontal pull', 'vertical pull', 'rear delt', 'biceps', 'hamstrings isolation'];
const COMPOUND: readonly string[] = ['squat', 'hinge', 'lunge', 'horizontal push', 'vertical push', 'horizontal pull', 'vertical pull'];
const ISOLATION: readonly string[] = ['chest isolation', 'lateral delt', 'rear delt', 'biceps', 'triceps', 'quads isolation', 'hamstrings isolation', 'calves'];
const STRENGTH = new Set(['strength', 'powerlifting']);
const PHOTO_OK = 'Both photos show the named move at thumbnail size.';

/** Words that name the implement, not the movement. */
const IMPLEMENT = new Set(['barbell', 'dumbbell', 'cable', 'kettlebell', 'band', 'machine', 'lever', 'leverage', 'smith', 'ez', 'e', 'z', 'bar', 'with', 'the', 'a', 'on', 'to', 'of', 'and']);

/** The movement of a name, implement words left out ("Barbell Curl" and "Curl" are one movement). */
export function movementKey(name: string): string {
  const words = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .filter((w) => !IMPLEMENT.has(w));
  return [...new Set(words)].sort().join(' ');
}

const sameGroup = (a: readonly EquipmentId[], b: readonly EquipmentId[]) => a.length === b.length && a.every((x) => b.includes(x));

/** The gear reasons: anything not given by the source's equipment and the name's implement words. */
function gearReasons(c: CandidateRecord): string[] {
  const base = sourceGear(c.equipment, c.id);
  if (!base) return [`gear named by hand: the source says "${c.equipment}"`];
  const out: string[] = [];
  // A group the name's own words ask for is derived (a "Pulldown" on a cable source is the pulldown
  // station); the builder already proved the source's equipment is met (rules.ts checkGear).
  const named = nameWordGear(c.id);
  const byName = (r: readonly EquipmentId[]) => named.some((g) => g.some((id) => r.includes(id)));
  for (const g of base.requires) if (!c.requires.some((r) => sameGroup(r, g) || byName(r))) out.push('gear replaced by hand: the source gives another');
  for (const r of c.requires) {
    if (base.requires.some((g) => sameGroup(r, g)) || byName(r)) continue;
    out.push(`gear added by hand: ${r.join(' or ')}`);
  }
  if (!c.timed && c.load !== base.load) out.push(c.load === 'unknown' ? 'load unknown: the logger cannot count it' : `load set by hand: ${c.load}`);
  return [...new Set(out)];
}

/** The pattern reasons: the source's category, force and mechanic against the pattern. */
function patternReasons(c: CandidateRecord): string[] {
  const out: string[] = [];
  if (!c.ladder) return [`no deck slot: ${c.pattern} is not a swap ladder`];
  if (!STRENGTH.has(c.category)) out.push(`pattern disagrees with the source category: ${c.category}`);
  if (PUSH.includes(c.pattern) && c.force !== 'push') out.push(`pattern disagrees with the source force: ${c.force ?? 'none'}, a ${c.pattern} move pushes`);
  if (PULL.includes(c.pattern) && c.force !== 'pull') out.push(`pattern disagrees with the source force: ${c.force ?? 'none'}, a ${c.pattern} move pulls`);
  if (COMPOUND.includes(c.pattern) && c.mechanic !== 'compound') out.push(`pattern disagrees with the source mechanic: ${c.mechanic ?? 'none'}, a ${c.pattern} move is compound`);
  if (ISOLATION.includes(c.pattern) && c.mechanic !== 'isolation') out.push(`pattern disagrees with the source mechanic: ${c.mechanic ?? 'none'}, a ${c.pattern} move is isolation`);
  return out;
}

/** Names of abs movements: the trunk or the legs curl or lift, a rollout, a plank. */
const ABS_NAME = /\bcrunch(es)?\b|\bsit[\s-]?ups?\b|\bleg raises?\b|\broll[\s-]?outs?\b|\bplanks?\b/i;
/** The same movements in the steps, or the abs worked by name (never a tip to only keep them tight). */
const ABS_STEPS: readonly RegExp[] = [
  /\bcrunch(es|ing)?\b/i,
  /\bflex(ing)?\b[^.]*\bspine\b/i,
  /\bcurl(ing)?\b[^.]*\b(up|torso|upper body)\b/i,
  /\blift your torso\b/i,
  /\b(raise|lift) your legs\b/i,
  /\b(bring|pull|tuck)(ing)?\b[^.]*\b(knees?|thighs)\b[^.]*\b(in|into|towards?)\b/i,
  /\b(using|squeez\w+|contract\w*)\b[^.]*\babs\b/i,
];

/** The candidate's own words that show an abs movement; null: its source "abdominals" is not a sure "Abs". */
export function absEvidence(c: Pick<CandidateRecord, 'name' | 'instructions'>): string | null {
  const steps = c.instructions.join(' ');
  return ABS_NAME.exec(c.name)?.[0] ?? ABS_STEPS.map((re) => re.exec(steps)?.[0]).find((m) => m !== undefined) ?? null;
}

function muscleReasons(c: CandidateRecord): string[] {
  const out: string[] = [];
  if (c.checks.muscles.how.startsWith('corrected by hand')) out.push('muscles corrected by hand');
  if (c.muscleOverride?.why.startsWith('set by hand')) out.push('shoulder part set by hand');
  if (c.muscleOverride?.why === SHOULDER_NOT_SURE) out.push('shoulder part not sure: the move raises the arm both ways, a person sets it');
  if (!c.regions.primary.length) out.push('no sure primary muscle');
  // A source row with no steps has nothing to check its muscles against (Side Jackknife's only muscle, abs, is a guess).
  if (!c.instructions.some((l) => l.trim())) out.push('no source instructions: nothing to check the muscles against');
  // Honesty Dec 25: the source's own name or steps say the obliques ("the main emphasis is on your obliques")
  // but its muscles do not list them: its "abdominals" is not a sure abs label until a person sets it.
  if (!c.primaryMuscles.includes('obliques') && /\bobliques?\b/i.test(`${c.name} ${c.instructions.join(' ')}`)) out.push('obliques named in its own name or steps but not among its muscles');
  // Honesty Dec 26: the source files hinges, side bends, overhead holds and twists under "abdominals" too.
  if (c.primaryMuscles.includes('abdominals') && !absEvidence(c)) out.push('abs not shown by its own name or steps: no curl, leg raise, rollout or plank, a person sets the muscle');
  return out;
}

function photoReasons(c: CandidateRecord, input: UsableInput): string[] {
  const out: string[] = [];
  if (!input.hasPhotos(c)) out.push('photos: its own photos are missing');
  if (c.checks.photo.confidence !== 'contact-sheet') out.push('photos: not looked at');
  else if (c.checks.photo.note !== PHOTO_OK) out.push(`photo note: ${c.checks.photo.note}`);
  const careful = input.careful.get(c.id);
  if (careful !== undefined) out.push(`unsure at the photo pre check: ${careful || 'check carefully'}`);
  return out;
}

/** Every candidate, usable in the decks or held with its reasons, in the file's order. */
export function candidateVerdicts(input: UsableInput): CandidateVerdict[] {
  const catalogKeys = new Map(input.catalog.map((m) => [`${m.equipment ?? 'none'}|${movementKey(m.name)}`, m.name]));
  return input.candidates.map((c) => {
    const reasons = [...patternReasons(c), ...gearReasons(c), ...muscleReasons(c), ...photoReasons(c, input)];
    const dup = catalogKeys.get(`${c.equipment ?? 'none'}|${movementKey(c.name)}`);
    if (dup) reasons.push(`duplicate of a catalog move: the same movement and implement as ${dup}`);
    return reasons.length ? { id: c.id, pattern: c.pattern, usable: false, reasons } : { id: c.id, pattern: c.pattern, usable: true };
  });
}

/**
 * The candidates the decks offer on this phone: the usable ones and the ones approved here, minus the
 * ones marked Wrong or Fix here (the phone's own Review always wins).
 */
export function deckCandidateIds(verdicts: readonly CandidateVerdict[], rows: readonly CandidateReviewRow[]): string[] {
  const decided = new Map(rows.map((r) => [r.id, r.decision]));
  return verdicts
    .filter((v) => (decided.has(v.id) ? decided.get(v.id) === 'approve' : v.usable))
    .map((v) => v.id)
    .sort();
}

/** Usable per ladder pattern (the report). */
export function usableByPattern(verdicts: readonly CandidateVerdict[]): Partial<Record<Pattern | string, number>> {
  const out: Record<string, number> = {};
  for (const v of verdicts) if (v.usable) out[v.pattern] = (out[v.pattern] ?? 0) + 1;
  return out;
}
