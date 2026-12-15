// Issue 25: the finish ring used to say "3 of 2 this week" once the week passed its goal.
// Today already said "3 workouts this week" / "Goal of 2 met". The ring stays full either way.
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { weekFraction, weekWords, type WeekCount } from '../../../../lib/streak';
import { WeekRing } from '../WeekRing';

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const render = (week: WeekCount) => renderToStaticMarkup(<WeekRing week={week} />);

describe('finish week ring past the goal', () => {
  it('caps the arc and credits the extra session, never "3 of 2"', () => {
    const week: WeekCount = { count: 3, goal: 2, complete: true };
    const html = render(week);
    const words = weekWords(week);
    expect(html).toContain('data-fraction="1"');
    expect(html).toContain(`aria-label="${words.spoken}"`);
    expect(html).not.toContain('3 of 2');
    expect(text(html)).toBe('3 workouts this week Goal of 2 met.');
    expect(text(html)).not.toMatch(/\d of \d/);
  });

  it('never reads "4 of 3" (PLAN 5.1)', () => {
    const week: WeekCount = { count: 4, goal: 3, complete: true };
    const html = render(week);
    expect(html).not.toContain('4 of 3');
    expect(html).toContain('aria-label="4 workouts this week, goal of 3 met."');
    expect(text(html)).toBe('4 workouts this week Goal of 3 met.');
    expect(text(html)).not.toMatch(/\d of \d/);
    expect(html).toContain('data-fraction="1"');
  });

  it('at the goal stays "2 of 2" and Week complete', () => {
    const html = render({ count: 2, goal: 2, complete: true });
    expect(html).toContain('aria-label="Week complete. 2 of 2 this week"');
    expect(text(html)).toBe('2 of 2 this week Week complete.');
    expect(html).toContain('data-fraction="1"');
  });

  it('short of the goal stays "1 of 3 this week" with no done line', () => {
    const week: WeekCount = { count: 1, goal: 3, complete: false };
    const html = render(week);
    expect(html).toContain('aria-label="1 of 3 this week"');
    expect(text(html)).toBe('1 of 3 this week');
    expect(html).not.toContain('finish-week-complete');
    expect(html).toContain(`data-fraction="${weekFraction(week)}"`);
  });
});
