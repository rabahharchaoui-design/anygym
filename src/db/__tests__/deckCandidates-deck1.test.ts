// PLAN DECK1 (A): the decks get the usable candidates when they open, and this phone's own Review
// decisions win both ways: a usable move marked Wrong stays out, a held move approved here comes in.
import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { saveCandidateDecision } from '../candidateReviews';
import { loadDeckCandidates } from '../deckCandidates';
import { isKnownCandidate, loadCandidateFile, setApproved, setDeckCandidates } from '../../data/candidateGate';
import { demoFor } from '../../data/exerciseInfo';
import { decisionRow } from '../../lib/candidates/review';

// From reports/deck1-candidates.md: usable, and held (a gear added by hand).
const USABLE = 'Shotgun_Row';
const HELD = 'Dumbbell_Lying_Rear_Lateral_Raise';

let db: AnyGymDB;
let name: string;
beforeEach(async () => {
  await loadCandidateFile();
  name = `deck1-${Math.random()}`;
  db = new AnyGymDB(name);
  await db.open();
});
afterEach(async () => {
  db.close();
  await Dexie.delete(name);
  setApproved([]);
  setDeckCandidates([]);
});

describe('DECK1: the deck candidates on a phone', () => {
  it('nothing before a deck opens; the usable ones (with their own photos) once it does; a held one never', async () => {
    expect(isKnownCandidate(USABLE)).toBe(false);
    expect(demoFor(USABLE)).toBeNull();
    expect(await loadDeckCandidates(db)).toBeGreaterThan(0);
    expect(isKnownCandidate(USABLE)).toBe(true);
    expect(demoFor(USABLE)!.webp[0]).toBe(`exc/${USABLE}/0.webp`);
    expect(isKnownCandidate(HELD)).toBe(false);
  });
  it("this phone's Review wins both ways", async () => {
    await loadDeckCandidates(db);
    await saveCandidateDecision(decisionRow(USABLE, 'wrong', 1), db);
    expect(isKnownCandidate(USABLE)).toBe(false);
    await saveCandidateDecision(decisionRow(HELD, 'approve', 2), db);
    expect(isKnownCandidate(HELD)).toBe(true);
    await saveCandidateDecision(decisionRow(USABLE, 'approve', 3), db);
    expect(isKnownCandidate(USABLE)).toBe(true);
  });
});
