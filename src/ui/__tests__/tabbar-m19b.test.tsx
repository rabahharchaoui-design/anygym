import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { TabBar } from '../TabBar';
import { TABS } from '../tabs';

// PLAN M19b: the Monolith tab bar draws an icon over each word from the one TABS list, keeps the
// words as the links' names, and follows Reduce Motion live (motion's own hook reads it once).
describe('tab bar (PLAN M19b)', () => {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={['/history']}>
      <TabBar />
    </MemoryRouter>,
  );

  it('one link per TABS entry, in order, each an icon then its word', () => {
    const links = html.match(/<a [^>]*>.*?<\/a>/g) ?? [];
    expect(links).toHaveLength(TABS.length);
    links.forEach((a, i) => {
      expect(a).toContain(`data-testid="tab-${TABS[i]!.id}"`);
      expect(a).toMatch(/<svg[^>]*aria-hidden="true"/);
      expect(a.replace(/<[^>]+>/g, '')).toBe(TABS[i]!.label);
      // The word is the last span (the specs read the label there).
      expect(a).toMatch(new RegExp(`<span class="[^"]*label[^"]*">${TABS[i]!.label}</span></a>$`));
    });
  });

  it('the You tab is named "You" (YOU1), and only the active tab carries the mark', () => {
    expect(html).toContain('>You</span>');
    expect(html.match(/data-pill/g)).toHaveLength(1);
    const history = (html.match(/<a [^>]*>.*?<\/a>/g) ?? []).find((a) => a.includes('data-testid="tab-history"'))!;
    expect(history).toContain('aria-current="page"');
    expect(history).toContain('data-pill');
  });

  it('reads Reduce Motion live, never once at mount', () => {
    const src = readFileSync(join(__dirname, '../TabBar.tsx'), 'utf8');
    expect(src).toContain('useReducedMotionLive()');
    expect(src).not.toMatch(/\buseReducedMotion\b/);
  });
});
