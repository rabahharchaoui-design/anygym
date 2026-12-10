// PLAN M19e (Grok feel audit, Nov 29): with Reduce Motion the Coach card's chevron and extra rows and
// "Why this plan"'s mark do not turn or grow. CSS media queries follow the setting live.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
/** The rules inside `@media (prefers-reduced-motion: reduce)` blocks. */
const reduced = (src: string) => [...src.matchAll(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/g)].map((m) => m[1]).join('\n');

describe('Reduce Motion stops the Coach and Why this plan motion', () => {
  it('Coach: the chevron and the extra rows have no transition', () => {
    const r = reduced(css('today/Coach.module.css'));
    expect(r).toMatch(/\.more svg,\s*\.reveal > div \{\s*transition: none;/);
  });
  it('Coach: the rows never animate a height (compositor only)', () => {
    expect(css('today/Coach.module.css')).not.toMatch(/transition:[^;]*grid-template-rows/);
  });
  it('Why this plan: the mark has no transition', () => {
    expect(reduced(css('intake/IntakeReveal.module.css'))).toMatch(/\.whySummary::after \{\s*transition: none;/);
  });
});
