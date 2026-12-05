import { appendFileSync, mkdirSync } from 'node:fs';
import { test, type Page } from '../fixtures';

// PLAN M11 (1): shots of every screen into reports/monolith/audit-before/ (see tests/audit-m11.spec.ts).
// File <group>-<screen>-<device>.jpg, an index line in .index.jsonl (scripts/audit-index.mjs makes INDEX.md).
export const DIR = process.env.AUDIT_DIR ?? 'reports/monolith/audit-before';
const STATUS = process.env.AUDIT_STATUS ?? '/tmp/m11-status.md';
export const DEVICE: Record<string, string> = { 'iPhone SE': 'iPhone-SE', 'iPhone 15': 'iPhone-15-Pro', 'iPhone 17 Pro Max': 'iPhone-17-Pro-Max', '320 floor': '320-floor' };

export async function shot(page: Page, group: string, name: string, how: string, full = false, dir = DIR, wait = 700, device?: string) {
  mkdirSync(dir, { recursive: true });
  await page.waitForTimeout(wait);
  const dev = device ?? DEVICE[test.info().project.name]!;
  const file = `${group}-${name}-${dev}.jpg`;
  await page.screenshot({ path: `${dir}/${file}`, type: 'jpeg', quality: 70, fullPage: full });
  appendFileSync(`${dir}/.index.jsonl`, `${JSON.stringify({ file, group, name, dev, how })}\n`);
  appendFileSync(STATUS, `${group}/${name} ${dev} ok\n`);
}
export const note = (line: string) => appendFileSync(STATUS, `${line}\n`);

/**
 * An item's own shots (PLAN Q3a1): `<dir>/<name>-<project>.jpg`, any project (the 320 floor and the
 * Pro Max too), the same JPEG settings as the audit.
 */
export async function shotIn(page: Page, dir: string, name: string, full = false) {
  mkdirSync(dir, { recursive: true });
  await page.waitForTimeout(400);
  const dev = DEVICE[test.info().project.name] ?? test.info().project.name.replace(/\s+/g, '-');
  await page.screenshot({ path: `${dir}/${name}-${dev}.jpg`, type: 'jpeg', quality: 70, fullPage: full });
}
