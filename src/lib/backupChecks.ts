// Backup record checks (SPEC 9.2), split from lib/backup.ts (PLAN 3.5e, code organization: a file
// over 400 lines is split when touched, behavior unchanged). Table driven: each record type lists its
// required fields and, when present, its optional ones. A backup with one record that does not match
// is refused before anything on the phone changes.
import type { DumbbellRange } from '../db/types';
import { definitionShapeOk } from './backupPlans';
import { isKnownPlate, validDumbbellRange, validStackStep } from './load';
import { isReviewRow } from './candidates/review';
import { EFFORTS } from './coach/types';
import { BADGE_IDS } from './badges/catalog';
import { isPhotoRow } from './profilePhoto';
import { validRestDefault } from './restDefault';
import { FOCUS_PICKS } from './intake/options';
import type { TableName } from './backup';

export type Rec = Record<string, unknown>;
export type Check = (v: unknown) => boolean;
export const isObj = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
export const str: Check = (v) => typeof v === 'string';
export const num: Check = (v) => typeof v === 'number' && Number.isFinite(v);
const bool: Check = (v) => typeof v === 'boolean';
export const oneOf = (...xs: unknown[]): Check => (v) => xs.includes(v);
const orNull = (c: Check): Check => (v) => v === null || c(v);
const listOf = (c: Check): Check => (v) => Array.isArray(v) && v.every(c);
export const recordOf = (c: Check): Check => (v) => isObj(v) && Object.values(v).every(c);
const tuple = (...cs: Check[]): Check => (v) => Array.isArray(v) && v.length === cs.length && cs.every((c, i) => c(v[i]));

type Shape = { req: Record<string, Check>; opt?: Record<string, Check> };
export const shape = ({ req, opt = {} }: Shape): Check => (v) =>
  isObj(v) && Object.entries(req).every(([k, c]) => c(v[k])) && Object.entries(opt).every(([k, c]) => v[k] === undefined || c(v[k]));

export const unit = oneOf('lb', 'kg');
const LOAD_KINDS = ['barbell', 'dumbbell_each', 'single', 'stack', 'plate_machine', 'bodyweight', 'timed'] as const;
const BAR_IDS = ['olympic', 'womens', 'ez_curl', 'trap', 'smith'] as const;

/** Plates per side that are all real plates of that unit (PLATE_SPECS): an unknown size would crash drawing and solving. */
export const knownPlates = (u: unknown): Check => (v) => listOf(num)(v) && (u === 'lb' || u === 'kg') && (v as number[]).every((w) => isKnownPlate(w, u));

/**
 * A stored load (SPEC 5.5): kind, unit and a numeric total; every other number numeric when there,
 * and its plates per side real plates of the load's own unit (PLAN 1.7k).
 */
export const isLoad: Check = (v) =>
  shape({
    req: { kind: oneOf(...LOAD_KINDS), unit, total: num },
    opt: { barWeight: num, barId: oneOf(...BAR_IDS), legacyBarUnresolved: oneOf(true), perSide: listOf(num), collars: num, stackValue: num, added: num, horns: oneOf(1) },
  })(v) &&
  // A one horn snapshot (PLAN 3.6w) is a plate machine's only.
  ((v as Rec).horns === undefined || (v as Rec).kind === 'plate_machine') &&
  ((v as Rec).perSide === undefined || knownPlates((v as Rec).unit)((v as Rec).perSide)) &&
  // An unresolved legacy bar (PLAN 2.0c) is a barbell set without a barId: never both.
  ((v as Rec).legacyBarUnresolved === undefined || ((v as Rec).kind === 'barbell' && (v as Rec).barId === undefined));

const isSet = shape({
  req: { id: str, sessionId: str, exerciseId: str, order: num, kind: oneOf('warmup', 'work', 'drop'), uncertain: bool },
  opt: {
    reps: num,
    seconds: num,
    load: isLoad,
    rpe: num,
    note: str,
    failure: bool,
    importMap: shape({ req: { fileName: str, catalogId: orNull(str), match: oneOf('exact', 'variant', 'none'), by: oneOf('name', 'you') } }),
    gymId: str,
  },
});

/** A dumbbell range that makes sense (positive step, min ≥ 0, max ≥ min, a bounded list): never a frozen picker. */
const dumbbellRange: Check = (v) => shape({ req: { min: num, max: num, step: num } })(v) && validDumbbellRange(v as DumbbellRange);

/** A machine's saved answer: a stack step that makes sense, any other weight a finite number ≥ 0. */
const equipmentWeight: Check = (v) => {
  if (!shape({ req: { kind: oneOf('plates_only', 'starting_resistance', 'stack_step', 'bar_weight'), value: orNull(num) } })(v)) return false;
  const { kind, value } = v as { kind: string; value: number | null };
  if (value === null) return true;
  return kind === 'stack_step' ? validStackStep(value) : value >= 0;
};

const bars = shape({ req: Object.fromEntries(BAR_IDS.map((b) => [b, orNull(num)])) });

/** The weights a gym stores in one unit. A step that would break the pin list (0, negative, 1e-12) is refused before anything is replaced (PLAN 1.7j). */
const unitAnswers = {
  unit,
  dumbbellRange: orNull(dumbbellRange),
  bars,
  stackStep: (v: unknown) => num(v) && validStackStep(v as number),
  equipmentWeights: recordOf(equipmentWeight),
  plateInventory: listOf(shape({ req: { weight: num, enabled: bool } })),
};

const gymShape = shape({
  req: {
    id: str,
    name: str,
    type: oneOf('full', 'hotel', 'home', 'none'),
    ...unitAnswers,
    equipment: listOf(str),
    collars: oneOf('none', 'competition'),
    plateColors: oneOf('black', 'color'),
    isActive: bool,
    createdAt: num,
  },
  opt: { city: str, lastUsedAt: num, timeBudgetMin: num, machineHorns: recordOf(oneOf(1, 2)), equipmentCheckedAt: num, rackAside: dumbbellRange, rackDoubt: num, otherUnit: shape({ req: unitAnswers, opt: { equipmentCheckedAt: num, rackDoubt: num } }) },
});

/** Every plate in a gym's inventory, enabled or not, is a real plate of its unit, the kept other unit's too (PLAN 1.7k: a 999 kg plate crashed loading). */
const inventoryKnown = (g: Rec): boolean => (g.plateInventory as Array<{ weight: number }>).every((p) => isKnownPlate(p.weight, g.unit as 'lb' | 'kg'));

/** One changed slot of a workout (PLAN 3.4). */
const sessionSwap = shape({
  req: { slot: str, current: str },
  opt: { kept: listOf(str), auto: bool, always: bool, reason: str, noFit: bool },
});

/** What a time budget left out of a workout's plan day (PLAN 3.6). */
/** A built Quick workout's targets for one exercise (PLAN 3.5a). */
const range = (v: unknown) => num(v) || tuple(num, num)(v);
// PLAN 3.5b: `pair` marks a superset or circuit member (its group, its place in it, the group's size).
const quickPair = (v: unknown) => shape({ req: { group: num, index: num, size: num } })(v) && (v as Rec).size === Math.round((v as Rec).size as number) && ((v as Rec).size as number) >= 2 && ((v as Rec).index as number) >= 0 && ((v as Rec).index as number) < ((v as Rec).size as number);
const quickTarget = (v: unknown) => shape({ req: { sets: num, restSec: num }, opt: { reps: range, seconds: range, pair: quickPair } })(v);

const dayTrim = shape({
  req: { drop: listOf(str), sets: recordOf(num) },
  // PLAN 3.5b round 2: a fitted plan day's rest and pairs (additive).
  opt: { mobility: listOf(str), rest: recordOf(num), pairs: listOf(listOf(str)) },
});

/** The new optional schedule fields are checked without rejecting older intake shapes. */
const intake: Check = (v) => isObj(v) &&
  (v.scheduleStyle === undefined || oneOf('fixed', 'flexible', 'weekly')(v.scheduleStyle)) &&
  (v.focusPicks === undefined || listOf((id) => FOCUS_PICKS.some((p) => p.id === id))(v.focusPicks));
const localWeekKey: Check = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const date = new Date(`${v}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === v && date.getUTCDay() === 1;
};

// PLAN 3.6d (audit A7): the coach's rows (db/coachTypes.ts, lib/coach/types.ts). A source or
// reason is any text, so a newer coach's words never make a file damaged.
const reps = oneOf('low', 'high');
const coachTarget = shape({
  req: { value: num, unit, loadKind: oneOf(...LOAD_KINDS), reason: str, source: str, setAt: num },
  opt: { added: num, until: num, fewerSets: bool, reps },
});
const coachLift = shape({
  req: { key: str, exerciseId: str, updatedAt: num },
  opt: { target: coachTarget, learned: shape({ req: { estimate: orNull(num), rate: orNull(num), scale: num, at: num } }) },
});
const coachChange = shape({
  req: { id: str, cardId: str, weekKey: str, appliedAt: num, key: str, exerciseId: str, name: str, loadKind: oneOf(...LOAD_KINDS), unit, from: num, to: num, reason: str, source: str },
  opt: { fromTotal: num, toAdded: num, until: num, fewerSets: bool, reps, undoneAt: num, prevTarget: orNull(coachTarget), outcome: oneOf('miss', 'good', 'easy') },
});

/** What every stored record must look like, per table. Exported for the tests. */
export const RECORD_CHECKS: Record<TableName, Check> = {
  profile: shape({
    req: { id: str, defaultUnit: unit, createdAt: num },
    opt: { name: str, goal: str, level: str, daysPerWeek: num, lastBackupAt: num, backedUpSessionIds: listOf(str), backupSnoozeUntil: num, intakeDoneAt: num, intake, distanceUnit: oneOf('km', 'mi'), measureUnit: oneOf('cm', 'in'), dislikes: shape({ req: {}, opt: { soft: recordOf(num), never: listOf(str), lefts: recordOf(listOf(str)), asked: listOf(str) } }), coach: shape({ req: {}, opt: { autoLevelUp: bool, autoIntroAt: num } }), quickIdeas: shape({ req: {}, opt: { shown: listOf(str), prev: listOf(str), at: num } }), weeklySchedule: shape({ req: { weekKey: localWeekKey, weekdays: listOf(oneOf('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun')), answeredAt: num } }), welcomeTour: oneOf('pending', 'done'), restDefaultSec: validRestDefault },
  }),
  gyms: (v) => gymShape(v) && [v as Rec, (v as Rec).otherUnit as Rec | undefined].every((g) => !g || inventoryKnown(g)),
  // PLAN 3.5, 3.6d: a generated plan's definition is under the row's own id with days that hold
  // something. Never judged by this phone's gate (an approved move may be in it): the plan
  // registry decides after the restore whether it runs here (lib/backupPlans.ts).
  plans: (v) => shape({ req: { id: str, name: str, source: oneOf('curated', 'generated'), createdAt: num }, opt: { definition: (d) => definitionShapeOk(d, (v as Rec).id) } })(v),
  planDays: shape({ req: { id: str, planId: str, order: num, name: str } }),
  sessions: shape({
    req: { id: str, gymId: str, startedAt: num, imported: bool },
    opt: { planId: str, dayId: str, endedAt: num, timeBudgetMin: num, importSeq: num, importHash: str, note: str, exerciseIds: listOf(str), weekIndex: num, rowAdjust: recordOf(num), swaps: listOf(sessionSwap), suggestedRest: recordOf(num), trim: dayTrim, targets: recordOf(quickTarget), quickStyle: str },
  }),
  sets: isSet,
  runs: shape({
    req: { id: str, startedAt: num, type: str, movingSec: num, elapsedSec: num, distanceM: num, points: listOf(tuple(num, num, num, num)), gaps: listOf(tuple(num, num)), splits: listOf(num) },
    opt: { endedAt: num, goal: str, city: str, country: str, ghostOfRunId: str, intervalPreset: str, timeOnly: oneOf(true), autoPauses: listOf(tuple(num, num)) },
  }),
  exerciseSettings: shape({ req: { exerciseId: str, gymId: str }, opt: { loadType: oneOf(...LOAD_KINDS), barId: oneOf(...BAR_IDS), restSec: num, restOff: bool, note: str, alwaysUse: recordOf(str) } }),
  planState: shape({
    req: { id: oneOf('active'), planId: str, startedAt: num, weekIndex: num, nextDayIndex: num, doneDays: listOf(num) },
    opt: { partial: recordOf(num), pendingDayIndices: (v) => Array.isArray(v) && v.length > 0 && v.every((n) => num(n) && Number.isInteger(n) && n >= 0) && new Set(v).size === v.length, chosenDayIndex: (v) => num(v) && Number.isInteger(v) && (v as number) >= 0 },
  }),
  orderCounters: shape({ req: { sessionId: str, next: num } }),
  submissions: shape({ req: { id: str, sessionId: str, exerciseId: str, rev: num }, opt: { fp: str, at: num } }),
  tombstones: shape({ req: { id: str, sessionId: str, set: isSet, expiresAt: num }, opt: { undo: bool, token: str } }),
  // A pending Log set write (PLAN 1.7i): its id, draft key, revision and every value of the row.
  // With `mutation` (PLAN 2.0c): a change to a logged set not landed yet (db/mutations.ts).
  journal: (v) =>
    shape({ req: { id: str, sessionId: str, exerciseId: str, key: str, rev: num, draft: isDraft, at: num }, opt: { mutation: isMutation, covers: listOf(str) } })(v) &&
    (v as Rec).id === ((v as Rec).draft as Rec).id &&
    ((v as Rec).mutation === undefined || mutationIdOk(v as Rec)),
  // PLAN 3.5e: G's decision on one candidate move.
  candidateReviews: isReviewRow,
  coachLifts: coachLift,
  coachChanges: coachChange,
  coachCards: shape({ req: { id: str, state: oneOf('dismissed', 'used'), at: num } }),
  efforts: shape({ req: { sessionId: str, exerciseId: str, effort: oneOf(...EFFORTS), at: num } }),
  // PLAN M18a: one earned badge, only an M18 badge id.
  badges: shape({ req: { id: oneOf(...BADGE_IDS), earnedAt: num, sessionId: str } }),
  // PLAN YOU1: the one photo row, a real JPEG within the cap (id 'me', so never two).
  profilePhoto: isPhotoRow,
};

/**
 * A change's id names its own set, kind and revision (PLAN 2.0e): `mut:<kind>:<setId>:<rev>` with
 * the entry's whole revision 1 or more, or `mut:<kind>:<setId>` with revision 0 (before 2.0e).
 */
function mutationIdOk(j: Rec): boolean {
  const m = j.mutation as Rec;
  const base = `mut:${m.kind as string}:${m.setId as string}`;
  const rev = j.rev as number;
  if (j.id === base) return rev === 0;
  return Number.isInteger(rev) && rev >= 1 && j.id === `${base}:${rev}`;
}

/** A change to a logged set (PLAN 2.0c, db/types.ts MutationIntent): an edit's values or a set type. */
export const isMutation: Check = (v) =>
  shape({ req: { kind: oneOf('edit'), setId: str, change: shape({ req: { load: (x) => isLoad(x) }, opt: { reps: num, seconds: num } }) } })(v) ||
  shape({ req: { kind: oneOf('type'), setId: str, setKind: oneOf('warmup', 'work', 'drop'), failure: bool } })(v);

/** A pending set draft (lib/drafts.ts): ids, revisions, submission marker and stopwatch kept as they are. */
export const isDraft = shape({
  req: { id: str, load: orNull(isLoad) },
  opt: {
    plates: listOf(num),
    reps: num,
    seconds: num,
    type: oneOf('normal', 'warmup', 'drop', 'failure'),
    watch: shape({ req: { startedAt: orNull(num), accumulated: num } }),
    rev: num,
    submitted: num,
    pickKind: oneOf(...LOAD_KINDS),
    unit,
  },
});
