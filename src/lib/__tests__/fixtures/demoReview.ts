// PLAN D0: G's hand review of the catalog demos, read straight from the file for tests that pinned
// the earlier audit only rule (approved is shown, anything else hidden). PLAN D1: a demo whose
// pictures were replaced and approved (an entry in src/data/demoCredits.json) is shown too.
import { readFileSync } from 'node:fs';

const DECISIONS = (JSON.parse(readFileSync('data/reviews/demo-review-2026-11-19.json', 'utf8')) as { decisions: Record<string, { verdict: string }> }).decisions;
const REPLACED = new Set(Object.keys((JSON.parse(readFileSync('src/data/demoCredits.json', 'utf8')) as { credits: object }).credits));

/** True when this catalog id's demo is shown: G approved it on Nov 19, or D1 replaced its pictures. */
export const gApproved = (catalogId: string | null | undefined): boolean => !!catalogId && (DECISIONS[catalogId]?.verdict === 'approved' || REPLACED.has(catalogId));
