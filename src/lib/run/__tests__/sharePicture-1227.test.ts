import { describe, expect, it } from 'vitest';
import type { Run } from '../../../db/types';
import { posterOf, pictureFor, pictureWords, type MadePicture, type Poster } from '..';

const run = {
  id: 'r', startedAt: 0, endedAt: 600_000, type: 'free', movingSec: 600, elapsedSec: 600, distanceM: 2000, gaps: [], splits: [],
  points: Array.from({ length: 121 }, (_, i) => [40.78 + i * 0.00015, -73.96, i * 5000, 5]),
} as unknown as Run;

describe('the picture that may be shared (SPEC 12.9)', () => {
  const hidden = posterOf(run, 'km', true);
  const full = posterOf(run, 'km', false);
  const made = (from: Poster, file: string | null): MadePicture<Poster, string> => ({ from, file });

  it('has nothing to share before the first picture', () => {
    expect(pictureFor(hidden, null)).toEqual({ state: 'making', file: null });
  });

  it('hands out a picture for the card it was made from', () => {
    expect(pictureFor(hidden, made(hidden, 'trimmed.png'))).toEqual({ state: 'ready', file: 'trimmed.png' });
    expect(pictureFor(full, made(full, 'full.png'))).toEqual({ state: 'ready', file: 'full.png' });
  });

  it('never hands out the full route once start and end are hidden again', () => {
    expect(pictureFor(hidden, made(full, 'full.png'))).toEqual({ state: 'making', file: null });
    expect(pictureFor(full, made(hidden, 'trimmed.png')).file).toBeNull();
  });

  it('waits for a new card even when it looks the same (an updated run)', () => {
    const again = posterOf(run, 'km', true);
    expect(again).toEqual(hidden);
    expect(pictureFor(again, made(hidden, 'trimmed.png')).state).toBe('making');
  });

  it('says so when it could not be made, only for the card that failed', () => {
    expect(pictureFor(hidden, made(hidden, null))).toEqual({ state: 'failed', file: null });
    expect(pictureFor(hidden, made(full, null)).state).toBe('making');
  });

  it('has plain words for waiting and failing, none when ready', () => {
    expect([pictureWords('making'), pictureWords('failed'), pictureWords('ready')]).toEqual(['Making the picture', 'Picture not made. Nothing was shared.', '']);
  });
});
