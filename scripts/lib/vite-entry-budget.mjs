// THE MAIN CHUNK HAS A BUDGET (architecture pass, 2026-12-26).
//
// The main chunk is the one file every climber downloads and parses before the first screen draws.
// It was cut from 1,700 to 1,555 KB on 2026-11-14 (#3308) and nothing held it there: six weeks later
// it measured 1,822 KB, because a new sheet is added to App with a plain `import` at the top of
// ClimbMatch.jsx, which puts it in the main chunk whether or not any first screen draws it. No build
// step said so; chunkSizeWarningLimit only prints a warning, and it was set above the real size.
//
// So the production build now FAILS when the main chunk passes ENTRY_BUDGET_KB, and prints the size
// on every build so the trend is in each CI log. When it fails, do not raise the number first:
//   - a pop-up, sheet or screen that opens on a tap goes in lib/lazyScreens.js (suspended(...), and
//     the preload list), not in a plain import at the top of ClimbMatch.jsx;
//   - to see what the chunk holds, build and read its source map by file (the map is written beside
//     the chunk: build.sourcemap is "hidden").
// Raise the budget only for code the first screen really needs, in the same PR, saying why.
//
// Enforced on the production build only (vite.config.js itself, writing to "dist"). The browser-walk
// configs under scripts/ and vite.review.config.js import vite.config.js, so they carry this plugin
// too, but they add their own instrumentation or build a different page: for them it only reports.
export const ENTRY_BUDGET_KB = 1540;

export function entryBudgetPlugin(budgetKb = ENTRY_BUDGET_KB) {
  let enforce = false;
  return {
    name: "climbmatch-entry-budget",
    apply: "build",
    configResolved(config) {
      enforce = /(^|[\\/])dist$/.test(config.build.outDir) && /[\\/]vite\.config\.js$/.test(config.configFile || "") && !config.build.ssr;
    },
    generateBundle(_options, bundle) {
      const entries = Object.values(bundle).filter((c) => c.type === "chunk" && c.isEntry);
      for (const c of entries) {
        const kb = Math.round(Buffer.byteLength(c.code, "utf8") / 1000);
        console.log(`\n[entry-budget] main chunk ${c.fileName}: ${kb} KB (budget ${budgetKb} KB${enforce ? "" : ", not enforced for this build"})`);
        if (enforce && kb > budgetKb) {
          this.error(
            `The main chunk is ${kb} KB, over its ${budgetKb} KB budget (scripts/lib/vite-entry-budget.mjs). ` +
            `It is what every climber downloads before the first screen. A pop-up, sheet or screen that opens on a tap ` +
            `belongs in lib/lazyScreens.js, not in a plain import at the top of ClimbMatch.jsx. ` +
            `Raise the budget only for code the first screen needs, and say why in the same PR.`,
          );
        }
      }
    },
  };
}
