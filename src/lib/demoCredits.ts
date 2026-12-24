// PLAN D1 (batches 1 to 4, owner decisions of Dec 25): demo pictures that are not from free-exercise-db.
// Each replaced exercise has one credit entry in src/data/demoCredits.json with everything its
// licence asks for (CC BY: author, title, source, licence and the changes made). An entry is added
// only after the owner approves the pictures; scripts/demo-review.ts then un-hides that demo and
// Settings, About credits it. Pure, so the app, the script and the tests share one definition.
import { BANNED_HOSTS, SEQUENCE_LICENSES, https, text } from './demoSequence';

export const CREDITS_FORMAT = 'anygym-demo-credits-v1';

/**
 * D1's rule: public domain, CC0 or CC BY only (never NC, ND or SA). The Pexels License is the one
 * named exception: the owner's pre-launch decision of Dec 25 (relayed in the inbox) allows
 * Pexels-licensed clips. Every such entry must carry its exact pexels.com video page URL and the
 * Pexels licence URL. Anything else stays refused.
 */
export const PEXELS_LICENSE = 'Pexels License';
export const PEXELS_LICENSE_URL = 'https://www.pexels.com/license/';
export const CREDIT_LICENSES = [...SEQUENCE_LICENSES, PEXELS_LICENSE] as const;
/** An exact Pexels video page: https://www.pexels.com/video/<words>-<numeric id>/ */
const PEXELS_VIDEO_PAGE = /^https:\/\/www\.pexels\.com\/video\/[a-z0-9-]+-\d+\/$/;
export type CreditLicense = (typeof CREDIT_LICENSES)[number];

export interface DemoCredit {
  /** The catalog name, as the app shows it. */
  exercise: string;
  kind: 'video' | 'photo';
  title: string;
  author: string;
  /** Where the source lives, in words ("YouTube", "Pexels"). */
  site: string;
  sourceUrl: string;
  license: CreditLicense;
  licenseUrl: string;
  /** What was done to the source ("resized and cropped"). */
  changes: string;
  /** The day the owner approved the pictures (YYYY-MM-DD). */
  approved: string;
}

export class DemoCreditsError extends Error {
  override name = 'DemoCreditsError';
}

const FIELDS = ['exercise', 'kind', 'title', 'author', 'site', 'sourceUrl', 'license', 'licenseUrl', 'changes', 'approved'] as const;

/** Why one credit entry is not complete, or null when it is. */
export function creditProblem(raw: unknown): string | null {
  const c = raw as Partial<Record<keyof DemoCredit, unknown>> | null;
  if (!c || typeof c !== 'object' || Array.isArray(c)) return 'not an object';
  for (const k of Object.keys(c)) if (!(FIELDS as readonly string[]).includes(k)) return `unknown field ${k}`;
  for (const k of ['exercise', 'title', 'author', 'site', 'changes'] as const) if (!text(c[k])) return `no ${k}`;
  if (c.kind !== 'video' && c.kind !== 'photo') return `kind must be video or photo, got ${String(c.kind)}`;
  if (!https(c.sourceUrl)) return 'no https source URL';
  if (!https(c.licenseUrl)) return 'no https licence URL';
  if (!CREDIT_LICENSES.includes(c.license as CreditLicense)) return `licence ${String(c.license)} is not public domain, CC0, CC BY or the Pexels License`;
  if (c.license === PEXELS_LICENSE) {
    if (!PEXELS_VIDEO_PAGE.test(c.sourceUrl)) return 'a Pexels entry needs its exact pexels.com video page URL';
    if (c.licenseUrl !== PEXELS_LICENSE_URL) return `a Pexels entry's licence URL is ${PEXELS_LICENSE_URL}`;
  }
  if (!text(c.approved) || !/^\d{4}-\d{2}-\d{2}$/.test(c.approved)) return 'no approval date';
  const host = new URL(c.sourceUrl).hostname.toLowerCase();
  if (BANNED_HOSTS.some((b) => host.includes(b))) return `source ${host} is never used`;
  return null;
}

/**
 * Reads src/data/demoCredits.json. Refuses the whole file (throws) when its format is wrong, an id
 * is not in the catalog, or any entry is incomplete: a demo is never shown without its credit.
 */
export function parseDemoCredits(raw: unknown, catalogIds: ReadonlySet<string>): Map<string, DemoCredit> {
  const file = raw as { format?: unknown; credits?: unknown } | null;
  if (!file || typeof file !== 'object' || file.format !== CREDITS_FORMAT) throw new DemoCreditsError(`Demo credits refused: format is not ${CREDITS_FORMAT}.`);
  if (!file.credits || typeof file.credits !== 'object' || Array.isArray(file.credits)) throw new DemoCreditsError('Demo credits refused: no credits object.');
  const out = new Map<string, DemoCredit>();
  for (const [id, c] of Object.entries(file.credits as Record<string, unknown>)) {
    const why = !catalogIds.has(id) ? 'not in the catalog' : creditProblem(c);
    if (why) throw new DemoCreditsError(`Demo credits refused: ${id}: ${why}.`);
    out.set(id, c as DemoCredit);
  }
  return out;
}

/** One credit as it reads in Settings, in parts so the title and the licence can be links. */
export interface CreditLine {
  id: string;
  exercise: string;
  /** "Frames from the video" */
  lead: string;
  title: string;
  sourceUrl: string;
  /** "by Avid Fitness on YouTube." */
  by: string;
  license: string;
  licenseUrl: string;
  /** "Resized and cropped." */
  changes: string;
}

const sentence = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}${/[.!?]$/.test(s) ? '' : '.'}`;

/** The credits in exercise name order, worded for Settings (author, title, source, licence, changes). */
export function creditLines(credits: ReadonlyMap<string, DemoCredit>): CreditLine[] {
  return [...credits]
    .map(([id, c]) => ({
      id,
      exercise: c.exercise,
      lead: c.kind === 'video' ? 'Frames from the video' : 'Pictures from the photo',
      title: c.title,
      sourceUrl: c.sourceUrl,
      by: `by ${c.author} on ${c.site}.`,
      license: c.license,
      licenseUrl: c.licenseUrl,
      changes: sentence(c.changes),
    }))
    .sort((a, b) => a.exercise.localeCompare(b.exercise));
}

/** The whole credit as one plain sentence (screen readers, reports and tests). */
export const creditText = (l: CreditLine): string => `${l.exercise}: ${l.lead} "${l.title}" ${l.by} License: ${l.license}. ${l.changes}`;
