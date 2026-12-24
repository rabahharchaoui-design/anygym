// PLAN D1 batch 1 (owner approved Dec 25): every demo picture not from free-exercise-db has a
// complete credit, a hidden demo still shows free-exercise-db's own files and needs none, and the
// replaced pictures follow D1's file rules (720 px wide or less, WebP twin of the same frame).
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { CREDIT_LICENSES, creditLines, creditProblem, creditText, parseDemoCredits, type DemoCredit } from '../demoCredits';
import { unhideReplaced } from '../demoReview';

const json = (p: string) => JSON.parse(readFileSync(p, 'utf8')) as unknown;
const catalog = json('data/catalog.json') as { exercises: { id: string; name: string }[] };
const IDS = new Set(catalog.exercises.map((e) => e.id));
const NAME = new Map(catalog.exercises.map((e) => [e.id, e.name]));
const credits = parseDemoCredits(json('src/data/demoCredits.json'), IDS);
const hidden = (json('src/data/demoHidden.json') as { hidden: string[] }).hidden;
const original = (json('data/free-exercise-db-photos.json') as { files: Record<string, string> }).files;

/** The git blob id of a file's bytes (what scripts/free-exercise-db-photos.mjs recorded). */
const blob = (bytes: Buffer) => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex').slice(0, 12);
const files = (id: string) => readdirSync(`public/ex/${id}`).filter((f) => /\.(jpg|webp)$/.test(f)).sort();
const fromFreeExerciseDb = (id: string, f: string) => original[`${id}/${f}`] === blob(readFileSync(`public/ex/${id}/${f}`));

/** Every replaced demo, by batch (D1 batch 1, then the moves of batches 2 to 4 that passed the gate). */
const REPLACED = [
  ...['Cable_Chest_Press', 'Machine_Bicep_Curl'],
  ...['Romanian_Deadlift', 'Sumo_Deadlift'],
  ...['Dumbbell_Lunges', 'Dumbbell_Step_Ups'],
  ...['Butterfly', 'Dead_Bug', 'Dumbbell_Rear_Lunge', 'Standing_Barbell_Calf_Raise'],
].sort();
// Held with a reason (.d1-status.md): Russian_Twist showed a medicine ball for a body only move, and
// the batch 1 moves with no clip; batches 2 to 4 below.
const STILL_HIDDEN = [
  ...['Russian_Twist', 'Bent_Over_Dumbbell_Rear_Delt_Raise_With_Head_On_Bench', 'Calf_Raises_-_With_Bands', 'Machine_Triceps_Extension', 'Natural_Glute_Ham_Raise', 'Standing_Leg_Curl'],
  ...['Barbell_Deadlift', 'Dumbbell_Bench_Press', 'Dumbbell_Bicep_Curl', 'Dumbbell_Flyes', 'Plank'],
  ...['Hanging_Leg_Raise', 'Incline_Dumbbell_Flyes', 'Side_Bridge'],
  ...['Glute_Kickback', 'Reverse_Crunch'],
];

describe('demo picture credits (src/data/demoCredits.json)', () => {
  it('every exercise whose pictures are not from free-exercise-db has a complete credit', () => {
    const replaced = readdirSync('public/ex').filter((id) => files(id).some((f) => !fromFreeExerciseDb(id, f)));
    expect(replaced.sort()).toEqual(REPLACED);
    for (const id of replaced) {
      expect(credits.has(id), id).toBe(true);
      expect(creditProblem(credits.get(id)), id).toBeNull();
      const c = credits.get(id)!;
      for (const k of ['author', 'title', 'sourceUrl', 'license', 'licenseUrl'] as const) expect(c[k], `${id} ${k}`).toMatch(/\S/);
    }
  });

  it('a credited exercise has all four files replaced (no frame left from the old pair) and the catalog name', () => {
    for (const [id, c] of credits) {
      expect(files(id), id).toEqual(['0.jpg', '0.webp', '1.jpg', '1.webp']);
      for (const f of files(id)) expect(fromFreeExerciseDb(id, f), `${id}/${f}`).toBe(false);
      expect(c.exercise).toBe(NAME.get(id));
    }
  });

  it('every hidden id still has free-exercise-db files only and no credit requirement', () => {
    for (const id of hidden) {
      expect(credits.has(id), id).toBe(false);
      for (const f of files(id)) expect(fromFreeExerciseDb(id, f), `${id}/${f}`).toBe(true);
    }
    for (const id of STILL_HIDDEN) expect(hidden, id).toContain(id);
    for (const id of REPLACED) expect(hidden, id).not.toContain(id);
  });

  it('replaced pictures: 720 px wide or less, and each WebP is the same frame as its JPEG', async () => {
    const small = async (p: string) => sharp(p).removeAlpha().resize(90, 50, { fit: 'fill' }).raw().toBuffer();
    // The share of pixels that differ by more than 40 levels: about 0 for a twin, a few percent for the
    // other frame even when the move is small (a step up), where an average difference is not.
    const diff = (a: Buffer, b: Buffer) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 3) if (Math.max(Math.abs(a[i]! - b[i]!), Math.abs(a[i + 1]! - b[i + 1]!), Math.abs(a[i + 2]! - b[i + 2]!)) > 40) n++;
      return (n / (a.length / 3)) * 100;
    };
    for (const id of REPLACED) {
      for (const f of files(id)) expect((await sharp(`public/ex/${id}/${f}`).metadata()).width, `${id}/${f}`).toBeLessThanOrEqual(720);
      for (const i of [0, 1]) {
        const jpg = await small(`public/ex/${id}/${i}.jpg`);
        const twin = diff(jpg, await small(`public/ex/${id}/${i}.webp`));
        const other = diff(jpg, await small(`public/ex/${id}/${1 - i}.webp`));
        expect(twin, `${id} frame ${i}`).toBeLessThan(0.5);
        expect(twin, `${id} frame ${i}`).toBeLessThan(other);
      }
    }
  });

  it('words each credit with author, title, source, licence and the changes made', () => {
    expect(creditLines(credits).filter((l) => ['Cable_Chest_Press', 'Machine_Bicep_Curl'].includes(l.id)).map(creditText)).toEqual([
      'Cable Chest Press: Frames from the video "Seated Cable Chest Press" by Avid Fitness on YouTube. License: CC BY 3.0. Resized and cropped.',
      'Machine Bicep Curl: Frames from the video "How to PROPERLY Bicep Curl Machine Press (LEARN FAST)" by Colossus Fitness on YouTube. License: CC BY 3.0. Resized and cropped.',
    ]);
    for (const l of creditLines(credits)) {
      const c = credits.get(l.id)!;
      expect(creditText(l), l.id).toBe(`${c.exercise}: Frames from the video "${c.title}" by ${c.author} on ${c.site}. License: ${c.license}. ${c.changes.charAt(0).toUpperCase()}${c.changes.slice(1)}.`);
    }
    const cable = creditLines(credits).find((l) => l.id === 'Cable_Chest_Press')!;
    expect(cable.sourceUrl).toBe('https://www.youtube.com/watch?v=ejeOnsAIXw4');
    expect(cable.licenseUrl).toBe('https://creativecommons.org/licenses/by/3.0/');
  });
});

describe('creditProblem refuses an incomplete or unlicensed entry', () => {
  const good: DemoCredit = { exercise: 'X', kind: 'video', title: 'T', author: 'A', site: 'YouTube', sourceUrl: 'https://www.youtube.com/watch?v=x', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', changes: 'resized', approved: '2026-12-25' };
  it('accepts a complete entry', () => expect(creditProblem(good)).toBeNull());
  it('the Pexels License, the one named exception (owner, Dec 25): only with its exact video page and the Pexels licence URL', () => {
    const px = { ...good, site: 'Pexels', license: 'Pexels License', licenseUrl: 'https://www.pexels.com/license/', sourceUrl: 'https://www.pexels.com/video/a-man-working-out-in-the-gym-4921620/' };
    expect(creditProblem(px)).toBeNull();
    for (const sourceUrl of ['https://www.pexels.com/', 'https://www.pexels.com/video/a-man-doing-biceps-exercises-with-d', 'https://www.pexels.com/search/videos/plank/', 'https://www.youtube.com/watch?v=x']) expect(creditProblem({ ...px, sourceUrl }), sourceUrl).toMatch(/video page/);
    expect(creditProblem({ ...px, licenseUrl: 'https://creativecommons.org/licenses/by/3.0/' })).toMatch(/licence URL/);
  });
  it.each(['exercise', 'title', 'author', 'site', 'changes', 'sourceUrl', 'licenseUrl', 'license', 'approved', 'kind'] as const)('without %s', (k) => {
    expect(creditProblem({ ...good, [k]: '' })).not.toBeNull();
    const rest: Record<string, unknown> = { ...good };
    delete rest[k];
    expect(creditProblem(rest)).not.toBeNull();
  });
  it('NC, ND and SA licences, plain http and banned sites', () => {
    for (const license of ['CC BY-NC 4.0', 'CC BY-SA 4.0', 'CC BY-ND 4.0', 'All rights reserved', 'Unsplash License']) expect(creditProblem({ ...good, license })).toMatch(/licence/);
    expect(creditProblem({ ...good, sourceUrl: 'http://example.com/x' })).toMatch(/source URL/);
    expect(creditProblem({ ...good, sourceUrl: 'https://musclewiki.com/x' })).toMatch(/never used/);
    expect(creditProblem({ ...good, extra: 1 })).toMatch(/unknown field/);
    expect(CREDIT_LICENSES).not.toContain('CC BY-SA 4.0');
  });
  it('a file with an id not in the catalog or an incomplete entry is refused whole', () => {
    const file = (credits: object) => ({ format: 'anygym-demo-credits-v1', credits });
    expect(() => parseDemoCredits(file({ Nope: good }), IDS)).toThrow(/Nope: not in the catalog/);
    expect(() => parseDemoCredits(file({ Russian_Twist: { ...good, author: '' } }), IDS)).toThrow(/Russian_Twist: no author/);
    expect(() => parseDemoCredits({ format: 'other', credits: {} }, IDS)).toThrow(/format/);
  });
});

describe('unhideReplaced', () => {
  it('drops only the replaced ids and keeps the sha and order', () => {
    expect(unhideReplaced({ catalogSha: 's', hidden: ['A', 'B', 'C'] }, ['B', 'Z'])).toEqual({ catalogSha: 's', hidden: ['A', 'C'] });
  });
});
