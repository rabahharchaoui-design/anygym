// The why notes on exercise cards (PLAN 3.5f): every line a card shows comes from the curated list
// in data/coach-facts.json (src/data/coachFacts.ts binds it). Pure: this file only picks the fact
// that is true of where a move sits in its workout, and fills the fact's {words} from the card's
// own sure data (its name, the muscle it trains, the move it follows or stands in for). No note is
// ever written here.
import type { EquipmentId } from '../db/types';
import type { Pattern } from './swap';
import { type Profile, isCompound, liftWord, muscleWord, sameMusclePair } from './order';

// 'next': Up next's reason (lib/upNext.ts); 'idea': an idea card's line where no logged rest says more (lib/quickFocus.ts).
export const FACT_ROLES = ['first', 'angle', 'compound', 'finish', 'isolation', 'late', 'pair', 'circuit', 'hold', 'swap', 'close', 'standin', 'about', 'other', 'next', 'idea'] as const;
/** Where a move sits: the day's first big lift, a second angle, the finish of a big lift, one of a pair... */
export type FactRole = (typeof FACT_ROLES)[number];

export type CoachFact = {
  id: string;
  role: FactRole;
  /** Only for these movement patterns (none: any). */
  patterns?: Pattern[];
  /**
   * Open bug Dec 10 (no bad data): a fact about a pairing ("one of each") only where the workout has
   * it: this move and the earlier big lift it follows are one of each of these two patterns.
   */
  pairs?: [Pattern, Pattern];
  /**
   * Open bug Dec 13 (Grok honesty, no bad data): a fact about the moves done back to back with this one
   * only where the catalog's sure main muscles make it true: 'different', no two of them share a main
   * muscle; 'same', two of them do (SPEC 22 rule 5). Unknown muscles take the role's plain fact.
   */
  muscles?: Together;
  /**
   * Open bug Dec 15 (Grok honesty, no bad data): an "about" fact whose words are true only of moves on
   * this gear (a leg press is pressed seated, not stood up with). `notGear` and `notFor` (catalog ids):
   * never for these, a sentence would contradict how the move is done. Unknown gear takes the plain fact.
   */
  gear?: EquipmentId[];
  notGear?: EquipmentId[];
  notFor?: string[];
  /**
   * Honesty Dec 25: words that assume an added weight (weight, heavy, lighter, lift the most): only for a
   * move the app knows is loaded (data/coachFacts.ts loadedOf). A bodyweight, band or unknown move takes
   * the next fact that is true for it. validateFacts: every fact with such words carries it.
   */
  loaded?: true;
  /**
   * Words that call this the day's main lift (biggest, a big lift): never on a card whose lead is not
   * the biggest lift for its target at this gym (NoteItem.lighter: a bigger one was left out for time).
   */
  main?: true;
  /** The card face: one short plain line. */
  line: string;
  /** Behind the info button: two sentences. */
  more: string;
};
/** Whether moves done back to back share a sure main muscle. */
export type Together = 'same' | 'different';
export type FactFile = { version: number; about?: string; facts: CoachFact[] };
/** The move a card is about, as its gear guards read it: the gear it needs and its ids (workout and catalog). */
export type MoveFacts = { gear: readonly string[]; ids: readonly string[]; loaded?: boolean };

export const FACT_WORDS = ['name', 'muscle', 'lift', 'from', 'partner', 'reason'] as const;
export type FactWords = Partial<Record<(typeof FACT_WORDS)[number], string>>;

/** The words a role always has (roleAt fills them); every other word may be missing. */
const SWAP_ROLES: readonly string[] = ['swap', 'close', 'standin'];
/** Words that claim an added weight (Honesty Dec 25). */
/** Words that call a move the day's main lift, on the roles a workout's own lifts get. */
const MAIN_WORDS = /\b(biggest|big lifts?)\b/i;
const MAIN_ROLES: readonly string[] = ['first', 'angle', 'compound'];
export const LOAD_WORDS = /\b(weights?|heavy|heavier|heaviest|light|lighter|lift the most|lift a little less|plates?)\b/i;
/** Roles whose fact is picked without the move's facts (by id, or for a swap card). */
const UNCHECKED_ROLES: readonly string[] = ['next', 'idea', 'swap', 'close', 'standin'];
/** Sets, reps or rest said to stay, be kept or not change. */
const KEPT_NUMBERS = /\b(sets?|reps?|rest|numbers)\b[^.]*\b(stays?|same|unchanged|kept|keeps?|do(es)? not change|don't change)\b/i;
const SURE_WORDS: Record<FactRole, readonly string[]> = { first: [], angle: [], compound: [], finish: ['muscle', 'lift'], isolation: [], late: [], pair: ['partner'], circuit: [], hold: [], swap: ['from'], close: ['from'], standin: ['from', 'reason'], about: [], other: [], next: [], idea: [] };

/** A card's note: the fact it came from and its two texts, words filled in. */
export type Note = { fact: string; why: string; more: string };

const wordsIn = (text: string): string[] => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);
export const fill = (text: string, words: FactWords): string => text.replace(/\{(\w+)\}/g, (_, k: string) => words[k as keyof FactWords] ?? '');

/** Words a training note never uses: nothing medical, no promise about the body (SPEC 14: never medical advice). */
const MEDICAL = /\b(injur\w*|pain\w*|heal\w*|cure\w*|prevent\w*|treat\w*|therap\w*|doctor\w*|disease\w*|rehab\w*|diagnos\w*|medic\w*|hormone\w*|testosterone)\b/i;
/** Jargon the app never shows (SPEC 13.1). */
const JARGON = /\b(superset\w*|hypertrophy|RPE|RIR|progressive overload|volume)\b/i;

/** Everything wrong with a facts file, in words (empty: fine). */
export function validateFacts(file: FactFile, patterns: readonly string[], equipment?: readonly string[]): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  for (const f of file.facts) {
    const at = `fact ${f.id}`;
    if (!/^[a-z]+(-[a-z]+)+$/.test(f.id)) out.push(`${at}: id must be words joined by dashes`);
    if (ids.has(f.id)) out.push(`${at}: id used twice`);
    ids.add(f.id);
    if (!(FACT_ROLES as readonly string[]).includes(f.role)) out.push(`${at}: unknown role ${f.role}`);
    for (const p of f.patterns ?? []) if (!patterns.includes(p)) out.push(`${at}: unknown pattern ${p}`);
    if (!f.line.trim() || f.line.length > 90) out.push(`${at}: the line is 1 to 90 characters`);
    if (/[.!?]$/.test(f.line.trim())) out.push(`${at}: the line has no full stop`);
    const sentences = f.more.split(/(?<=[.!?])\s+/).filter(Boolean);
    if (sentences.length !== 2) out.push(`${at}: more is exactly two sentences`);
    for (const text of [f.line, f.more]) {
      for (const w of wordsIn(text)) if (!(FACT_WORDS as readonly string[]).includes(w)) out.push(`${at}: unknown word {${w}}`);
      if (MEDICAL.test(text)) out.push(`${at}: medical wording`);
      if (JARGON.test(text)) out.push(`${at}: jargon`);
      if (/["“”]/.test(text)) out.push(`${at}: no quotes`);
    }
    for (const w of wordsIn(f.more)) if (!wordsIn(f.line).includes(w)) out.push(`${at}: more uses {${w}} the line does not`);
    // Honesty Dec 25: words that assume an added weight only on a move known to be loaded, and never on a
    // fact picked without its move (Up next, ideas, swaps), which could not check it.
    if (LOAD_WORDS.test(`${f.line} ${f.more}`) && !f.loaded) out.push(`${at}: words about weight need loaded`);
    if (MAIN_ROLES.includes(f.role) && MAIN_WORDS.test(`${f.line} ${f.more}`) && !f.main) out.push(`${at}: words about the main lift need main`);
    if (f.main && !MAIN_ROLES.includes(f.role)) out.push(`${at}: main is for first, angle or compound facts`);
    if (f.loaded && UNCHECKED_ROLES.includes(f.role)) out.push(`${at}: a ${f.role} fact is picked without its move, so it cannot be loaded`);
    // PLAN SWAP1: a swapped in move gets its own reps and rest (lib/swapPrescription.ts), so no swap fact promises the numbers stay.
    if (SWAP_ROLES.includes(f.role) && KEPT_NUMBERS.test(`${f.line} ${f.more}`)) out.push(`${at}: a swap fact never says the sets, reps or rest stay the same`);
    if (f.muscles !== undefined && (!['same', 'different'].includes(f.muscles) || (f.role !== 'pair' && f.role !== 'circuit'))) out.push(`${at}: muscles is same or different, on a pair or circuit fact`);
    const guards = [...(f.gear ?? []), ...(f.notGear ?? [])];
    if ((guards.length || f.notFor) && !['about', 'first'].includes(f.role)) out.push(`${at}: gear and notFor are for about or first facts`);
    for (const g of guards) if (equipment && !equipment.includes(g)) out.push(`${at}: unknown gear ${g}`);
    if (f.pairs && (f.pairs.length !== 2 || f.pairs[0] === f.pairs[1] || f.pairs.some((p) => !f.patterns?.includes(p)))) out.push(`${at}: pairs is two different patterns of its own`);
  }
  // Every role has a fact for any pattern that needs only the words that role always has, so every card always gets one.
  for (const role of FACT_ROLES) {
    const sure = new Set<string>(['name', ...SURE_WORDS[role]]);
    if (!file.facts.some((f) => f.role === role && !f.patterns && !f.muscles && !guarded(f) && !f.main && wordsIn(f.line).every((w) => sure.has(w)))) out.push(`role ${role}: no plain fact`);
  }
  return out;
}

const guarded = (f: CoachFact): boolean => !!(f.gear || f.notGear || f.notFor || f.loaded);
/** A fact's gear guards hold for this move (an unguarded fact always does; a guarded one needs the move known). */
function fitsMove(f: CoachFact, move: MoveFacts | null): boolean {
  if (!guarded(f)) return true;
  if (!move) return false;
  if (f.loaded && !move.loaded) return false;
  if (f.gear && !f.gear.some((g) => move.gear.includes(g))) return false;
  if (f.notGear?.some((g) => move.gear.includes(g))) return false;
  return !f.notFor?.some((id) => move.ids.includes(id));
}

/**
 * The fact for a role: the first one written for this pattern whose words the card has (and, for a
 * fact about a pairing, whose pairing `earlier` makes true; for a fact about the moves done with it,
 * whose muscles `together` makes true), else the first for any pattern. Always one
 * (validateFacts: every role has a plain fact).
 */
export function pickFact(facts: readonly CoachFact[], role: FactRole, pattern: Pattern | null, words: FactWords, earlier: Pattern | null = null, together: Together | null = null, move: MoveFacts | null = null, lighter = false): CoachFact {
  const paired = (f: CoachFact) => !f.pairs || (!!pattern && !!earlier && pattern !== earlier && f.pairs.includes(pattern) && f.pairs.includes(earlier));
  const can = (f: CoachFact) => f.role === role && wordsIn(f.line).every((w) => !!words[w as keyof FactWords]) && paired(f) && (!f.muscles || f.muscles === together) && fitsMove(f, move) && !(f.main && lighter);
  const fact = facts.find((f) => can(f) && !!pattern && !!f.patterns?.includes(pattern)) ?? facts.find((f) => can(f) && !f.patterns) ?? facts.find((f) => f.role === 'other' && wordsIn(f.line).length === 0);
  if (!fact) throw new Error(`No coach fact for ${role}`);
  return fact;
}

export const noteOf = (fact: CoachFact, words: FactWords): Note => ({ fact: fact.id, why: fill(fact.line, words), more: fill(fact.more, words) });

/**
 * A fact chosen by its id (Up next's reasons, an idea card's line): the claim is the file's own
 * sentence, only the names in {braces} are filled in. A missing id or word is a bug, never a made up line.
 */
export function noteById(facts: readonly CoachFact[], id: string, words: FactWords = {}): Note {
  const fact = facts.find((f) => f.id === id);
  if (!fact) throw new Error(`No coach fact ${id}`);
  const missing = wordsIn(fact.line).filter((w) => !words[w as keyof FactWords]);
  if (missing.length) throw new Error(`Coach fact ${id} needs {${missing.join('}, {')}}`);
  return noteOf(fact, words);
}

/** One move of a workout, as the notes read it. */
export type NoteItem = {
  profile: Profile;
  /** Known equipment and ids of this move. */
  move?: MoveFacts | null;
  /** Items sharing a group are done back to back. */
  group?: number;
  /** A hold, counted in seconds. */
  timed?: boolean;
  /** The person swapped it in for this move (by name); `close`: not the same movement pattern. */
  swappedFor?: { from: string; close?: boolean };
  /** A plan move the gym or the person's answers replaced: what it stands in for, and why. */
  standsIn?: { from: string; reason: string };
  /** The catalog's sure main muscles (empty or missing: not known for sure). */
  primaries?: readonly string[];
  /** Its workout's lead is not the biggest lift for the target at this gym: no main lift words (CoachFact.main). */
  lighter?: boolean;
};

/**
 * Whether moves done back to back share a main muscle; null when it is not sure. The catalog's sure
 * main muscles decide; when the catalog does not know a move, its movement pattern's muscles may still
 * say "same" (the plan tip's own rule, lib/coachTips.ts sameMuscle). "Different" needs the catalog for
 * every move and no pattern muscle shared either, so the card never contradicts the plan tip.
 */
export function musclesTogether(moves: readonly NoteItem[]): Together | null {
  const byPattern = sameMusclePair(moves.map((m) => m.profile)) !== null;
  const sets = moves.map((m) => m.primaries ?? []);
  for (let i = 0; i < sets.length; i++) for (let j = i + 1; j < sets.length; j++) if (sets[i]!.some((m) => sets[j]!.includes(m))) return 'same';
  // The catalog knows every move and none share: different, unless the patterns disagree (then not sure).
  if (sets.every((s) => s.length)) return byPattern ? null : 'different';
  return byPattern ? 'same' : null;
}

const firstWord = (p: Profile): string | undefined => (p.targets[0] ? muscleWord(p.targets[0]) : undefined);

/** Where item `i` sits in its workout, and the words its fact may use. */
export function roleAt(items: readonly NoteItem[], i: number): { role: FactRole; words: FactWords; earlier?: Pattern | null; together?: Together | null } {
  const it = items[i]!;
  const p = it.profile;
  const muscle = firstWord(p);
  const words: FactWords = { name: p.name, ...(muscle ? { muscle } : {}) };
  if (it.swappedFor) return { role: it.swappedFor.close ? 'close' : 'swap', words: { ...words, from: it.swappedFor.from } };
  if (it.standsIn) return { role: 'standin', words: { ...words, from: it.standsIn.from, reason: it.standsIn.reason } };
  if (p.role !== 'lift') return { role: 'other', words };
  // PLAN 3.5j: a cardio warm up before it does not make the first lift less first.
  const firstLift = items.slice(0, i).every((x) => x.profile.role === 'cardio');
  if (firstLift && isCompound(p) && (it.group === undefined || items.filter((x) => x.group === it.group).length < 3)) return { role: 'first', words };
  if (it.group !== undefined) {
    const mates = items.filter((x) => x !== it && x.group === it.group);
    const together = musclesTogether([it, ...mates]);
    if (mates.length >= 2) return { role: 'circuit', words, together };
    if (mates.length === 1) return { role: 'pair', words: { ...words, partner: mates[0]!.profile.name }, together };
  }
  if (it.timed) return { role: 'hold', words };
  const before = items.slice(0, i).map((x) => x.profile);
  if (isCompound(p)) {
    // The earlier big lift this one is a second angle to (its pattern decides a pairing fact).
    const first = before.find((q) => isCompound(q) && q.targets.some((m) => p.targets.includes(m)));
    return first ? { role: 'angle', words, earlier: first.pattern } : { role: 'compound', words };
  }
  if (p.tier >= 3) return { role: 'late', words };
  const anchor = before.find((q) => isCompound(q) && p.targets.some((m) => q.targets.includes(m) || q.helpers.includes(m)));
  if (anchor) {
    const shared = p.targets.find((m) => anchor.targets.includes(m) || anchor.helpers.includes(m))!;
    return { role: 'finish', words: { ...words, muscle: muscleWord(shared), lift: liftWord(anchor) } };
  }
  return { role: 'isolation', words };
}

/** The note of every move of a workout, in order: each one a fact from the file. */
export function notesFor(facts: readonly CoachFact[], items: readonly NoteItem[]): Note[] {
  return items.map((it, i) => {
    const { role, words, earlier, together } = roleAt(items, i);
    // A fact about lifting weight fits only a move known to be loaded (CoachFact.loaded); the others fall through.
    return noteOf(pickFact(facts, role, it.profile.pattern, words, earlier ?? null, together ?? null, it.move ?? null, !!it.lighter), words);
  });
}

/**
 * What a move is, on its own (the intake's cards): its pattern's "about" fact whose gear guards hold
 * for this move. Without the move's facts only unguarded facts fit, so a sentence that is true of
 * some moves of the pattern only (stand up with the weight) is never shown on a guess.
 */
export function aboutNote(facts: readonly CoachFact[], p: Pick<Profile, 'name' | 'pattern'>, move: MoveFacts | null = null): Note {
  const words: FactWords = { name: p.name };
  return noteOf(pickFact(facts, 'about', p.pattern, words, null, null, move), words);
}

/** Replace's cards: the same movement as the one it would stand in for (or the closest the gym has). */
export function swapNote(facts: readonly CoachFact[], p: Pick<Profile, 'name' | 'pattern'>, from: string, close = false): Note {
  const words: FactWords = { name: p.name, from };
  return noteOf(pickFact(facts, close ? 'close' : 'swap', p.pattern, words), words);
}
