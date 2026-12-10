import { describe, expect, it } from 'vitest';
import { assistClick } from '../hold';

// TF1-run review: only a click with detail 0 (no finger or mouse made it: VoiceOver, a switch control)
// asks End run / Unlock; a tap or a mouse click (detail 1, WebKit's own click after a tap included,
// measured in tests/codex-tfa-run-accessibility.spec.ts) never does.
describe('assistClick (TF1-run)', () => {
  it('a tap or a mouse click is never assistive', () => {
    expect(assistClick(1)).toBe(false);
    expect(assistClick(2)).toBe(false);
  });
  it('a click with detail 0 is an assistive activation', () => {
    expect(assistClick(0)).toBe(true);
  });
});
