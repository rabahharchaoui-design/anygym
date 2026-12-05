import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { badgeName } from '../../../lib/badges';
import { BadgePicture } from '../BadgePicture';

vi.mock('../../useCachedArt', () => ({ useCachedArt: () => null }));

it('shows a titanium fallback when the art is unavailable offline', () => {
  const html = renderToStaticMarkup(<BadgePicture id="first-workout" size={64} locked />);
  expect(html).toContain('role="img"');
  expect(html).toContain(`aria-label="${badgeName('first-workout')}"`);
  expect(html).toContain('data-state="words"');
  expect(html).not.toContain('<img');
});
