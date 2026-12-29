import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { firstDownload } from '../eagerCss';

// PLAN 7.3: the first download's chunk takes every app module index.html reaches statically (style
// files named by the eager-css modules too); node_modules are left to the bundler's own placement.
describe('firstDownload', () => {
  const graph: Record<string, string[]> = {
    '/app/index.html': ['/app/src/main.tsx'],
    '/app/src/main.tsx': ['/app/src/App.tsx', '/app/node_modules/react/index.js'],
    '/app/src/App.tsx': ['\0virtual:eager-css/screens/workout/WorkoutScreen'],
    '\0virtual:eager-css/screens/workout/WorkoutScreen': ['/app/src/screens/workout/Set.module.css'],
    '/app/src/screens/workout/WorkoutScreen.tsx': ['/app/src/screens/workout/Set.module.css'],
  };
  const ctx = { getModuleInfo: (id: string) => ({ importedIds: graph[id] ?? [] }) };
  const name = firstDownload('/app/index.html');
  it('puts the statically reached app modules and the eager styles in index', () => {
    expect(name('/app/src/App.tsx', ctx)).toBe('index');
    expect(name('/app/src/screens/workout/Set.module.css', ctx)).toBe('index');
  });
  it('leaves lazy screens and node_modules alone', () => {
    expect(name('/app/src/screens/workout/WorkoutScreen.tsx', ctx)).toBeNull();
    expect(name('/app/node_modules/react/index.js', ctx)).toBeNull();
  });
});

// The heavy parts moved out of the first download stay out: this walks the app's own static imports
// from main.tsx, as the build does. A type-only import costs nothing and is not followed. If this
// fails, load the part the way it was (lazySheet, lazyScreen, lazyPart), never with a plain import.
describe('what the startup file may not import', () => {
  const src = fileURLToPath(new URL('../../src', import.meta.url));
  const fileOf = (path: string) => [path, `${path}.ts`, `${path}.tsx`, `${path}/index.ts`, `${path}/index.tsx`].find((p) => existsSync(p) && statSync(p).isFile());
  const typeOnly = (clause: string) => /^type\b/.test(clause) || (/^\{[^}]*\}$/.test(clause) && clause.slice(1, -1).split(',').every((n) => !n.trim() || /^type\s/.test(n.trim())));
  const importedIds = (id: string): string[] => {
    if (id.endsWith('main')) return [fileOf(id)!];
    if (!/\.tsx?$/.test(id)) return [];
    const code = readFileSync(id, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    return [...code.matchAll(/^(?:import|export)\s+(?:([^'";]*?)\s+from\s+)?'(\.[^']+)'/gm)]
      .filter((m) => !typeOnly((m[1] ?? '').trim()))
      .flatMap((m) => fileOf(resolve(dirname(id), m[2]!)) ?? []);
  };
  const ctx = { getModuleInfo: (id: string) => ({ importedIds: importedIds(id) }) };
  const chunk = firstDownload(`${src}/main`);
  const starts = (path: string) => chunk(`${src}/${path}`, ctx) === 'index';

  it('follows the real imports', () => {
    for (const path of ['main.tsx', 'screens/TodayScreen.tsx', 'components/GymPill.tsx', 'data/plans.ts', 'ui/Sheet.tsx']) expect(starts(path), path).toBe(true);
  });
  it.each(['components/gym/GymSheet.tsx', 'screens/intake/Steps.tsx', 'data/glossary.ts', 'screens/workout/TimeBudgetSheet.tsx', 'screens/dev/ViewportDevScreen.tsx', 'components/info/illustrations.tsx'])('%s', (path) => {
    expect(existsSync(`${src}/${path}`)).toBe(true);
    expect(starts(path)).toBe(false);
  });
});

// A lazy screen with styles in a file of its own can be drawn without them (Safari holds a loaded
// stylesheet back while another is on its way; one that failed is never asked for again).
describe('every lazy screen ships its styles in the first CSS file', () => {
  const read = (path: string) => readFileSync(fileURLToPath(new URL(`../../src/${path}`, import.meta.url)), 'utf8');
  const eager = [...`${read('App.tsx')}\n${read('screens/lazyScreenStyles.ts')}`.matchAll(/^import 'virtual:eager-css\/screens\/([^']+)';/gm)].map((m) => m[1]);
  const screens = [...new Set([...read('screens/lazyScreens.ts').matchAll(/import\('\.\/([^']+)'\)/g)].map((m) => m[1]))];
  it('finds the lazy screens', () => expect(screens.length).toBeGreaterThan(20));
  it.each(screens)('%s', (screen) => expect(eager).toContain(screen));
  it('after the base styles, which the screens override', () => {
    const main = read('main.tsx');
    expect(main.indexOf('./screens/lazyScreenStyles')).toBeGreaterThan(main.indexOf('./styles/transitions.css'));
  });
});
