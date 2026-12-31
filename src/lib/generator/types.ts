// The generator's inputs, its dependencies, the shipped JSON shape, and the working model.
import type { GymType } from '../../db/types';
import type { CardioFavoriteId, CardioId, ExperienceId, FocusId, FocusPickId, ScheduleStyle, GoalId, PlaceAnswer, StyleId } from '../intake/options';
import type { CardioMove } from '../cardio';
import type { Muscle, Profile } from '../order';
import type { GymKit } from '../picker';
import type { Candidate, Pattern, Requires, SwapData } from '../swap';
import type { GoalFamily, Range } from '../generatorRules';

/** Bump when the rules change what comes out: frozen plans and saved plans name the version that made them. */
export const GENERATOR_VERSION = 3;

export type GeneratorInput = {
  /** Main first, Also second (SPEC 14 step 1). None: stay fit. */
  goals: readonly GoalId[];
  experience?: ExperienceId;
  /** 2 to 6; anything else is 3. */
  days?: number;
  /** The time picked; 75 means 75+ (no upper end). */
  minutes?: number;
  focus?: readonly FocusId[];
  focusPicks?: readonly FocusPickId[];
  scheduleStyle?: ScheduleStyle;
  easyOn?: readonly string[];
  /** Exercise ids (plan or catalog ids). */
  love?: readonly string[];
  never?: readonly string[];
  style?: StyleId;
  cardio?: CardioId;
  cardioFavorites?: readonly CardioFavoriteId[];
  gym: GymKit;
  place?: PlaceAnswer;
  /** Issue 21: the gym's own kind, when the gym came from a backup and may not say its place. */
  gymType?: GymType;
  /** Frozen curated plans: their own id, name, summary and gym type. */
  meta?: { id: string; name: string; summary: string; gymType: string };
  /**
   * PLAN 3.5a: learned soft dislikes (Quick workout left swipes), by exercise id: a higher count ranks
   * the exercise lower among what fits, never out (never a ban).
   */
  soft?: Readonly<Record<string, number>>;
  /** PLAN 3.5a: muscles this workout must not train (Quick workout "Hit what's fresh"). */
  avoidMuscles?: readonly Muscle[];
  /** PLAN 3.5a round 2: a slot takes only its own pattern (a small moves day never falls back to a row). */
  noFallback?: true;
};

export type GeneratorDeps = {
  data: SwapData;
  focusCandidates?: readonly Candidate[];
  /** PLAN 3.6g: sure lifts outside the ladders that a focus pick may be served with (approved on this phone), with the gear each needs. */
  focusLifts?: () => readonly Candidate[];
  focusFacts?: (id: string, profile: Profile) => { muscles: string[]; picks: FocusPickId[]; also?: FocusPickId[] };
  /** The ordering profile of an exercise id (data/order.ts profileFor). */
  profile: (id: string) => Profile;
  /** The plain name of an exercise id. */
  name: (id: string) => string;
  /** PLAN 3.5a: only these may be picked (Quick workout: a sure demo). Missing: anything that fits. */
  usable?: (id: string) => boolean;
  /**
   * PLAN 3.5j: sure cardio moves (G approved them on this phone), best first, with the machine each
   * needs. A day may open with one as its warm up. Missing or empty: no cardio move, never a guess.
   */
  cardio?: () => readonly CardioMove[];
  /**
   * PLAN 3.6p: names the state of everything these deps read that can change on this phone (the
   * approved moves). With it the same answers are built once and remembered until it changes
   * (memo.ts). Missing: every build is done anew.
   */
  stamp?: () => string | number;
};

// ---------------------------------------------------------------- the shipped JSON shape

export type RawItem = { exercise: string; id: string; reps?: Range; seconds?: Range; eachSide?: true; note?: string };
export type RawSingle = { type: 'single'; sets: number; restSec: number; warmup?: true } & RawItem;
export type RawPair = { type: 'superset'; sets: number; restSec: number; items: RawItem[]; /** PLAN 3.6g: the stretch block a Mobility pick ends a session with. */ mobility?: true };
export type RawFinisher = { name: string; minutes: number; requires: Requires };
export type RawDay = { focusWhy?: string[]; n: number; name: string; blocks: Array<RawSingle | RawPair>; finisher?: RawFinisher };
export type RawPlan = {
  id: string;
  name: string;
  summary: string;
  gymType: string;
  goal: GoalFamily;
  level: 'beginner' | 'intermediate';
  daysPerWeek: number;
  source: string;
  generator: number;
  focusReport?: import('../plan/focus').FocusReport;
  scheduleStyle?: ScheduleStyle;
  progressionMode: 'double';
  days: RawDay[];
};

/**
 * Why nothing here does what was wanted (lib/gapWords.ts says it): `gear`, this gym can do none of it; else
 * what leaves out everything it can: `easy` (the `joints` to go easy on), `never`, `level` (moves that take
 * years to learn), or alone `new` (a focus pick only: a brand new lifter is kept on this gym's machines). Empty: something here does it, so there is nothing to explain.
 */
export type Reason = { why: ReadonlyArray<'gear' | 'easy' | 'never' | 'level' | 'new'>; joints?: string[]; /** How many moves are left out by `never` and by `level`: "the one that fits", "the ones that fit". */ count?: { never?: number; level?: number } };
/** A movement a day wanted and did not get, and why. */
export type Gap = Reason & { pattern: Pattern };

/** What the generator did with the answers, so the reveal says only what is true. */
export type Applied = {
  focusReport?: import('../plan/focus').FocusReport;
  main: GoalId;
  also: GoalId | null;
  /** The Also goal changed the plan. */
  alsoUsed: boolean;
  /** Extra weekly sets per focus area that stayed after the time trim (2 to 4 counts). */
  focus: Array<{ id: FocusId; sets: number }>;
  /** Focus areas asked for that nothing here could add to (or the time trim took away). */
  focusMissed: FocusId[];
  /** Loved exercises in the plan, and those that did not fit. */
  loved: string[];
  lovedMissed: string[];
  /** Loved exercises on the never list too: left out for that, never for want of room (so not in lovedMissed). */
  lovedNever?: string[];
  /** Never list entries the ladders know (all left out). */
  never: number;
  /** "Go easy on" joints applied. */
  easyOn: string[];
  /** Patterns a day wanted and did not get (after fallbacks). */
  gaps: Pattern[];
  /** The same, each with its reason. Never stored: worked out with the plan. */
  gapWhy?: Gap[];
  finisher: string | null;
  /** PLAN 3.5j: the sure cardio move each day opens with (missing: none). */
  warmUp?: string;
  /** Per day, the workout header's estimate. */
  minutes: number[];
  /** Some day is still over the time picked after the trim. */
  over: boolean;
  /** PLAN 3.5j: a strength plan kept its long rests, so a short time fits fewer than 5 lifts a day. */
  restKept?: boolean;
};

export type GeneratorResult =
  | { ok: true; plan: RawPlan; applied: Applied }
  | { ok: false; reason: string; dayName: string; moves: number; gaps: Pattern[]; gapWhy: Gap[] };

// ---------------------------------------------------------------- working model

export type Item = {
  id: string;
  key: string;
  candidate: Candidate;
  profile: Profile;
  pattern: Pattern;
  sets: number;
  /** Sets added for a focus area (all of them for a move the focus added). */
  extra: number;
  focus?: FocusId;
  reps?: Range;
  seconds?: Range;
  rest: number;
  note?: string;
  /** PLAN 3.6g: one of the stretches of a Mobility pick's block. */
  mobility?: true;
};

export type Day = { name: string; items: Item[]; units: Item[][]; finisher?: RawFinisher; warmUp?: string };

export type Ctx = {
  input: GeneratorInput;
  deps: GeneratorDeps;
  main: GoalId;
  also: GoalId | null;
  family: GoalFamily;
  loveKeys: Set<string>;
  neverKeys: Set<string>;
  softOf: Map<string, number>;
  weekUsed: Map<Pattern, Set<string>>;
};
