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
