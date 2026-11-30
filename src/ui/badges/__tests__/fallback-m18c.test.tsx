import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { BadgePicture } from '../BadgePicture';

vi.mock('../../useCachedArt', () => ({ useCachedArt: () => null }));

it('shows a titanium fallback when the art is unavailable offline', () => {
  const html = renderToStaticMarkup(<BadgePicture id="first-workout" size={64} locked />);
  expect(html).toContain('picture unavailable');
  expect(html).not.toContain('<img');
});
