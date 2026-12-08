import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BADGE_IDS, artToWarm, badgeArt, type BadgeId } from '..';
import { badgeProgress } from '../progress';

// PLAN M18d: every M18 badge finds its final Monolith art in public/badges (and in the manifest), and
// every file there is used by M18 or kept for the future run and gym set: a missing or stray file fails.
const PUB = 'public/';
const manifest = JSON.parse(readFileSync(`${PUB}art-manifest.json`, 'utf8')) as { sets: { m18: string[]; future_run_and_gym: string[] }; badges: Record<string, { files: string[] }> };
const SUFFIXES = ['', '-1024', '-locked', '-locked-1024'];

describe('badge art lookup (M18d)', () => {
  it('the app badge list is exactly the manifest M18 set, with none of the 6 future badges', () => {
    expect([...BADGE_IDS].sort()).toEqual([...manifest.sets.m18].sort());
    for (const future of manifest.sets.future_run_and_gym) expect(BADGE_IDS as readonly string[]).not.toContain(future);
  });

  it('every badge maps to a 512 file and a -locked file that exist and that the manifest names', () => {
    const named = new Set(Object.values(manifest.badges).flatMap((b) => b.files));
    for (const id of BADGE_IDS) {
      for (const file of [badgeArt(id), badgeArt(id, true)]) {
        expect(existsSync(PUB + file), file).toBe(true);
        expect(named.has(file), `${file} in the manifest`).toBe(true);
      }
    }
    expect(badgeArt('new-pr')).toBe('badges/badge-new-pr.png');
    expect(badgeArt('lifted-t2', true)).toBe('badges/badge-lifted-t2-locked.png');
  });

  it('every file in public/badges is an M18 badge file or a future badge file (nothing unused, nothing stray)', () => {
    const known = new Set([...manifest.sets.m18, ...manifest.sets.future_run_and_gym].flatMap((slug) => SUFFIXES.map((s) => `badge-${slug}${s}.png`)));
    const files = readdirSync(`${PUB}badges`).filter((f) => !f.startsWith('.'));
    expect(files.filter((f) => !known.has(f))).toEqual([]);
    expect([...known].filter((f) => !files.includes(f))).toEqual([]);
  });

  it('saves ahead the earned art of every badge not owned yet, never a locked or future file', () => {
    expect(artToWarm([])).toEqual(BADGE_IDS.map((id) => badgeArt(id)));
    const owned: BadgeId[] = ['first-workout', 'workouts-t1', 'lifted-t3'];
    const urls = artToWarm(owned);
    expect(urls).toHaveLength(BADGE_IDS.length - owned.length);
    for (const id of owned) expect(urls).not.toContain(badgeArt(id));
    expect(urls.some((u) => u.includes('-locked'))).toBe(false);
    expect(artToWarm(BADGE_IDS)).toEqual([]);
  });
});

describe('early bird and night owl hints (M18d)', () => {
  it('say Start, because the rule reads the start time (SPEC 17.1)', () => {
    const entries = badgeProgress([], [], 3, 0);
    expect(entries.find((e) => e.id === 'early-bird')?.progress).toBe('Start a workout before 7 AM');
    expect(entries.find((e) => e.id === 'night-owl')?.progress).toBe('Start a workout after 9 PM');
    expect(entries.map((e) => e.progress).join(' ')).not.toMatch(/Finish a workout (before|after)/);
  });
});
