import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BadgePicture } from '../BadgePicture';

describe('badge pictures', () => {
  it('uses the locked picture only for locked badges', () => {
    expect(renderToStaticMarkup(<BadgePicture id="first-workout" size={64} locked />)).toContain('badge-first-workout-locked.png');
    expect(renderToStaticMarkup(<BadgePicture id="first-workout" size={64} />)).toContain('badge-first-workout.png');
  });
});
