import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DumbbellRangeFields, NoDumbbellsLine } from '../DumbbellRangeFields';

// PLAN G1b (G1c note 1): "No dumbbells" sits right under the heaviest wherever the rack fields are
// offered with it, and an empty rack says what to do in the reserved line (no layout shift).
const noop = () => undefined;

describe('No dumbbells beside the heaviest', () => {
  it('is offered with onNone, with the plain reason while nothing is typed', () => {
    const html = renderToStaticMarkup(<DumbbellRangeFields range={undefined} unit="lb" onRange={noop} onNone={noop} />);
    expect(html).toContain('data-testid="range-none"');
    expect(html).toContain('No dumbbells');
    expect(html).toContain('Type the heaviest, or pick No dumbbells.');
    // The fields start empty: nothing from a kind, nothing guessed.
    for (const k of ['min', 'max', 'step']) expect(html).toMatch(new RegExp(`<input[^>]*value=""[^>]*data-testid="range-${k}"|<input[^>]*data-testid="range-${k}"[^>]*value=""`));
    // The option comes after the heaviest field.
    expect(html.indexOf('range-none')).toBeGreaterThan(html.indexOf('range-max"'));
  });

  it('is not offered without onNone, and a complete rack shows its heaviest instead of the reason', () => {
    const html = renderToStaticMarkup(<DumbbellRangeFields range={{ min: 5, max: 50, step: 5 }} unit="lb" onRange={noop} />);
    expect(html).not.toContain('range-none');
    expect(html).toContain('Heaviest here: 50 lb');
    const offered = renderToStaticMarkup(<DumbbellRangeFields range={{ min: 5, max: 50, step: 5 }} unit="lb" onRange={noop} onNone={noop} />);
    expect(offered).not.toContain('Type the heaviest, or pick No dumbbells.');
  });

  it('a heaviest typed alone shows that weight and leaves the lightest and the step empty (issue 22)', () => {
    const html = renderToStaticMarkup(<DumbbellRangeFields range={{ min: 50, max: 50, step: 0.25, heaviestOnly: true }} unit="lb" onRange={noop} onNone={noop} />);
    expect(html).toContain('Heaviest here: 50 lb, about 22.7 kg');
    expect(html).not.toContain('Type the heaviest, or pick No dumbbells.');
    expect(html).toMatch(/value="50"[^>]*data-testid="range-max"|data-testid="range-max"[^>]*value="50"/);
    for (const k of ['min', 'step']) expect(html).toMatch(new RegExp(`value=""[^>]*data-testid="range-${k}"|data-testid="range-${k}"[^>]*value=""`));
    expect(html).not.toContain('value="0.25"');
  });

  it('a rack typed as one weight still shows the lightest and the step', () => {
    const html = renderToStaticMarkup(<DumbbellRangeFields range={{ min: 20, max: 20, step: 5 }} unit="lb" onRange={noop} onNone={noop} />);
    expect(html).toContain('Heaviest here: 20 lb');
    expect(html).toMatch(/value="5"[^>]*data-testid="range-step"|data-testid="range-step"[^>]*value="5"/);
  });

  it('leaves the answer and an Undo once picked', () => {
    const html = renderToStaticMarkup(<NoDumbbellsLine onUndo={noop} />);
    expect(html).toContain('No dumbbells here.');
    expect(html).toContain('data-testid="range-none-undo"');
  });
});
