import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { BadgePicture } from '../BadgePicture';

vi.mock('../../useCachedArt', () => ({ useCachedArt: () => null }));

// PLAN M18d: with no picture, a locked badge's square never looks like an earned one.
const css = readFileSync('src/ui/badges/BadgePicture.module.css', 'utf8');
const tokens = readFileSync('src/styles/tokens.css', 'utf8');
const rule = (selector: string) => css.slice(css.indexOf(`${selector} {`)).split('}')[0]!;
const background = (selector: string) => /background:\s*([^;]+);/.exec(rule(selector))?.[1]?.trim();

describe('badge fallback square (M18d)', () => {
  it('marks a locked fallback, and only a locked one', () => {
    expect(renderToStaticMarkup(<BadgePicture id="new-pr" size={64} locked />)).toContain('data-locked="true"');
    expect(renderToStaticMarkup(<BadgePicture id="new-pr" size={64} />)).not.toContain('data-locked');
  });

  it('earned is titanium, locked the dim locked tone with the hairline: different, both tokens', () => {
    const earned = background('.fallback');
    const locked = background('.slot[data-locked] .fallback');
    expect(earned).toBe('var(--titanium)');
    expect(locked).toBe('var(--surface-solid-2)');
    expect(locked).not.toBe(earned);
    expect(rule('.slot[data-locked] .fallback')).toContain('var(--hairline)');
    for (const v of [earned, locked, 'var(--hairline)']) expect(tokens).toContain(`${v!.slice(4, -1)}:`);
  });
});
