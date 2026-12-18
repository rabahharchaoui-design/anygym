// PLAN 7.3: a screen's JavaScript can be its own download while its styles stay in the first CSS file,
// in the very place and order they had when the screen was part of the first download.
//
// Why: main.tsx imports styles/base.css (.num, .pressable) after App, so base.css overrides every
// module style of the first download, and module styles of a lazy file (appended later) override
// base.css. Moving a screen's JavaScript out of the first download would flip that for every one of
// its styles (the logger's "Last time" line took its -20 px margin back, PLAN 7.3 verify). So
// `import 'virtual:eager-css/screens/workout/WorkoutScreen'` stands where the screen's own import
// stood: it imports, in the same depth-first order, every CSS file the screen's static imports reach.
import type { Plugin } from 'vite';

const PREFIX = 'virtual:eager-css/';
const RESOLVED = '\0' + PREFIX;
const isCss = (id: string) => /\.css(?:$|\?)/.test(id);

export function eagerCssPlugin(srcDir: string): Plugin {
  let build = false;
  return {
    name: 'anygym-eager-css',
    enforce: 'pre',
    configResolved(c) {
      build = c.command === 'build';
    },
    resolveId(id) {
      return id.startsWith(PREFIX) ? RESOLVED + id.slice(PREFIX.length) : null;
    },
    async load(id) {
      if (!id.startsWith(RESOLVED)) return null;
      // The dev server keeps every style in its own tag in import order: nothing to do there.
      if (!build) return 'export {};';
      const root = await this.resolve(`${srcDir}/${id.slice(RESOLVED.length)}`);
      if (!root) throw new Error(`eager-css: cannot find ${id.slice(RESOLVED.length)}`);
      const seen = new Set<string>();
      const css: string[] = [];
      const visit = async (mod: string): Promise<void> => {
        if (seen.has(mod)) return;
        seen.add(mod);
        const info = await this.load({ id: mod });
        for (const dep of info.importedIds) {
          if (isCss(dep)) {
            if (!css.includes(dep)) css.push(dep);
          } else if (!dep.includes('/node_modules/') && !dep.startsWith('\0')) {
            await visit(dep);
          }
        }
      };
      await visit(root.id);
      if (process.env.EAGER_CSS_DEBUG) console.log(`eager-css ${id.slice(RESOLVED.length)}: ${seen.size} modules, ${css.length} css`);
      return css.map((f) => `import ${JSON.stringify(f)};`).join('\n') + '\nexport {};\n';
    },
  };
}

type ModuleInfoLike = { importedIds: readonly string[] } | null;

/**
 * The rolldown chunk name of the first download: every module index.html reaches through static
 * imports. Unlike rolldown's own '$initial' tag, it also takes the style files the virtual modules
 * above name: imported only for their styles, the bundler sees them as unused there and would
 * leave them with the lazy screen, after base.css.
 */
export function firstDownload(entry: string) {
  let initial: Set<string> | null = null;
  return (id: string, ctx: { getModuleInfo(id: string): ModuleInfoLike }): string | null => {
    if (!initial) {
      initial = new Set();
      const stack = [entry];
      while (stack.length) {
        const m = stack.pop()!;
        if (initial.has(m)) continue;
        initial.add(m);
        for (const dep of ctx.getModuleInfo(m)?.importedIds ?? []) if (!initial.has(dep)) stack.push(dep);
      }
    }
    return initial.has(id) && !id.includes('/node_modules/') ? 'index' : null;
  };
}
