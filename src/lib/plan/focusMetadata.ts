// Validate saved explanations before displaying counts from a restored definition.
import { JOINT_WORD } from '../gapWords';
import { FOCUS_PICKS, type FocusPickId } from '../intake/options';
import type { FocusReport } from './focus';

const HELD = ['maxed', 'budget', 'rank', 'room'];
const STATES = ['extra', 'plenty', 'short', 'no_move', 'no_share'];
const count = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;
const amount = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const isPick = (id: unknown) => FOCUS_PICKS.some((f) => f.id === id);
const each = (v: unknown, ok: (o: Record<string, unknown>) => boolean) => Array.isArray(v) && v.every((x) => !!x && typeof x === 'object' && ok(x as Record<string, unknown>));

const WHYS = ['easy', 'never', 'level', 'new'];
/** A pick's own reason (generator/types.ts Reason), as the app writes it: never gear (that is `gear`). */
function isReason(v: unknown): boolean {
  if (!v || typeof v !== 'object') return false;
  const { why, joints, count: n } = v as Record<string, unknown>;
  if (!Array.isArray(why) || !why.length || !why.every((w) => WHYS.includes(w as string))) return false;
  if (why.includes('easy') !== (Array.isArray(joints) && joints.length > 0 && joints.every((j) => typeof j === 'string' && j in JOINT_WORD))) return false;
  return n === undefined || (!!n && typeof n === 'object' && Object.values(n).every(count));
}

/** A saved focus report, or undefined when anything in it is not what the app writes (reports from before round 2 have no state, parts or dayExtra, those before round 3 no dayLead or coveredBy, those before PLAN 3.6g no under or gear, those before 3.6g2 no rides, held or helped, those before Dec 27 no blocked: all still read). */
export function readFocusReport(v: unknown): FocusReport | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  if (!count(o.budget) || o.budget > 12 || !count(o.spent) || o.spent > o.budget || !Array.isArray(o.days)) return undefined;
  const priority = (p: Record<string, unknown>) =>
    isPick(p.id) && count(p.requested) && p.requested <= 4 && count(p.extra) && p.extra <= 12 && count(p.total) && typeof p.shortfall === 'boolean'
    && (p.minutes === undefined || amount(p.minutes)) && (p.session === undefined || amount(p.session)) && (p.reason === undefined || typeof p.reason === 'string')
    && (p.atLimit === undefined || p.atLimit === true) && (p.noMove === undefined || p.noMove === true) && (p.gear === undefined || p.gear === true) && (p.helped === undefined || p.helped === true) && (p.blocked === undefined || isReason(p.blocked))
    && (p.state === undefined || STATES.includes(p.state as string))
    && (p.under === undefined || count(p.under)) && (p.shared === undefined || count(p.shared)) && (p.coveredBy === undefined || (Array.isArray(p.coveredBy) && p.coveredBy.every(isPick)))
    && (p.held === undefined || HELD.includes(p.held as string)) && (p.heldBy === undefined || isPick(p.heldBy)) && (p.rides === undefined || (!!p.rides && typeof p.rides === 'object' && count((p.rides as Record<string, unknown>).extra) && Array.isArray((p.rides as Record<string, unknown>).on) && ((p.rides as Record<string, unknown>).on as unknown[]).every(isPick)))
    && (p.parts === undefined || each(p.parts, (x) => typeof x.muscle === 'string' && x.muscle.length < 40 && count(x.sets)));
  if (!each(o.priorities, priority)) return undefined;
  if (!o.days.every((d) => Array.isArray(d) && d.every((s) => typeof s === 'string' && s.length < 500))) return undefined;
  if (o.dayExtra !== undefined && !(Array.isArray(o.dayExtra) && o.dayExtra.every((d) => each(d, (x) => isPick(x.id) && count(x.extra) && (x.minutes === undefined || amount(x.minutes)))))) return undefined;
  if (o.dayLead !== undefined && !(Array.isArray(o.dayLead) && o.dayLead.every((x) => x === null || isPick(x)))) return undefined;
  const report = o as unknown as FocusReport;
  if (new Set(report.priorities.map((p) => p.id as FocusPickId)).size !== report.priorities.length) return undefined;
  return structuredClone(report);
}
