import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { SwapSheet } from '../SwapSheet';

// Render the sheet contents without a browser portal. Effects have not run yet, so
// this is the initial state while the asynchronous preference read is pending.
vi.mock('../../../ui/Sheet', () => ({ Sheet: ({ children }: { children: ReactNode }) => children }));

// SPEC 0.1 and 20.3: never offer a hidden exercise; do not guess while its preferences are unknown.
// audit-audit-theme-empty-and-error-states-20261205.md, MAJOR finding 1.
// Fixed in fix-bugs-1211b (SwapSheet.tsx: no choices until the preferences are read; a failed read says so with Try again).
it('does not offer a replacement before saved preferences are read', () => {
  const html = renderToStaticMarkup(createElement(SwapSheet, {
    open: true,
    onClose: vi.fn(),
    name: 'Barbell Back Squat',
    options: { noPattern: false, choices: [{ id: 'front-squat', name: 'Front Squat', reason: 'Same movement', loadType: 'barbell', photo: null }] },
    canAlways: false,
    onPick: vi.fn(),
    onStopAlways: vi.fn(),
  }));
  expect(html).not.toContain('data-testid="swap-choice-front-squat"');
});
