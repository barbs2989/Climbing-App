// One-off: does "How N points add up" (lib/RankBreakdown.jsx) behave across OPENINGS, failures and refocus -- in a real
// browser, with the real component and the real React Query? Four review rounds (#4318-#4355) found caching bugs that the
// server-side render probe cannot see (it runs no effects and no fetches). This one needs no database: lib/supabase.js is
// replaced by a stub whose rpc() the test controls (succeed with given rows, fail, or hang), and the QueryClient carries
// the app's own defaults (main.jsx: staleTime 60 s, gcTime 30 min, retry up to 3). It asserts:
//   1. an opening shows its rows;
//   2. a SECOND opening shows the second read's rows, never the first's (a climb made private since must not come back);
//   3. an opening whose read FAILS shows the error and Try again, never an earlier opening's rows;
//   4. Try again reads afresh and shows the rows;
//   5. visibilitychange (React Query v5's focus signal; a bare focus event is not one) and online events while the sheet is open fire NO read and keep the list on screen;
//   6. an opening whose read HANGS shows the loading state, never an earlier opening's rows;
//   7. when the server's total differs from the tapped row, the board is asked to re-read ONCE (not again on focus);
//   8. when that re-read failed (boardBehind), the sheet says the row may be behind;
//   9. a hung opening's query is REMOVED from the cache when the sheet closes (no pile-up of stalled queries).
// The targets carry NO openedAt, as a careless caller would: the sheet makes its own id per opening.
//   node scripts/oneoff/probe-ranks-sheet-states.mjs
import { build } from "esbuild";
import { chromium } from "playwright-core";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-ranks-sheet-states.mjs");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cm-sheet-"));
const stub = path.join(tmp, "supabase-stub.js");
fs.writeFileSync(stub, `export const RECOVERY_LINK = false;
export const USE_DB = true;
const chain = () => new Proxy(function () {}, { get: (_, k) => k === "then" ? undefined : chain(), apply: () => chain() });
export const supabase = {
  rpc: (fn, args) => window.__rpc(fn, args),
  from: () => chain(),
  auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
  channel: () => chain(), removeChannel: () => {},
};
`);
const ENTRY = `
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import RankBreakdown from ${JSON.stringify(path.join(ROOT, "lib/RankBreakdown.jsx"))};
const qc = new QueryClient({ defaultOptions: { queries: { networkMode: "always", staleTime: 60 * 1000, gcTime: 30 * 60 * 1000,
  retry: (n) => n < 3, retryDelay: 50 } } });
function App() {
  const [t, setT] = useState(null);
  window.__open = (extra) => setT({ userId: "u1", areaId: null, version: "v", board: "points", disc: "all", name: "Mia", isMe: false,
    label: "Send points", total: "79", fmt: "79 pts", suffix: "pts", totalNum: 79, onNewer: () => { window.__newer++; }, ...(extra || {}) });
  window.__close = () => setT(null);
  return t ? React.createElement(RankBreakdown, { target: t, onClose: () => setT(null), boardBehind: !!window.__boardBehind }) : null;
}
window.__qc = qc;
createRoot(document.getElementById("root")).render(React.createElement(QueryClientProvider, { client: qc }, React.createElement(App)));
`;
const out = path.join(tmp, "bundle.js");
await build({
  stdin: { contents: ENTRY, resolveDir: ROOT, loader: "js" }, bundle: true, format: "iife", platform: "browser", outfile: out, logLevel: "error",
  jsx: "automatic", loader: { ".jsx": "jsx", ".tsx": "tsx", ".ts": "ts", ".png": "dataurl", ".svg": "dataurl" },
  define: { "import.meta.env": JSON.stringify({ VITE_USE_DB: "true", BASE_URL: "/" }), "process.env.NODE_ENV": '"development"' },
  plugins: [{ name: "supabase-stub", setup(b) { b.onResolve({ filter: /^\.{1,2}\/(.*\/)?supabase(\.js)?$/ }, () => ({ path: stub })); } }],
});

const L = (id, name, sp) => ({ log_id: id, hidden: false, route_id: "r" + id, route_name: name, grade: "5.10a", area_name: "Probe Crag", date_climbed: "2026-11-20", tick_type: "Redpoint", tier: "gps", disc: "sport", raw_disc: "rock", sent: true, recent: true, classic: false, climb_ft: 30, send_pts: sp, onsight_pts: 0, route_key: "r" + id, day_key: "2026-11-20", peak_key: null, summary: null });
const SUM = (total, vis) => ({ log_id: null, hidden: true, summary: { all: { points: { total, vis, priv: total > vis } } } });
const ROWS_A = [L("a1", "Climb Alpha One", 43), L("a2", "Climb Alpha Two", 36), SUM(79, 79)];
const ROWS_B = [L("b1", "Climb Bravo One", 43), SUM(43, 43)];

let fails = 0;
const ok = (c, m) => { console.log((c ? "  ok    " : "  FAIL  ") + m); if (!c) fails++; };
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.setContent(`<!doctype html><html><body><div id="root"></div><script>
    window.__calls = 0; window.__newer = 0; window.__mode = "ok"; window.__rows = []; window.__boardBehind = false;
    window.__rpc = (fn) => { window.__calls++; if (window.__mode === "fail") return Promise.resolve({ data: null, error: { message: "probe failure" } });
      if (window.__mode === "hang") return new Promise(() => {}); return Promise.resolve({ data: JSON.parse(JSON.stringify(window.__rows)), error: null }); };
  </script><script>${fs.readFileSync(out, "utf8").replace(/<\/script/g, "<\\/script")}</script></body></html>`);
  const text = () => page.evaluate(() => document.body.innerText);
  const set = (o) => page.evaluate((o) => Object.assign(window, o), o);
  const waitFor = async (re, ms = 5000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (re.test(await text())) return true; await page.waitForTimeout(50); } return false; };

  // 1
  await set({ __mode: "ok", __rows: ROWS_A }); await page.evaluate(() => window.__open());
  ok(await waitFor(/Climb Alpha One/), "1: an opening shows its rows");
  // 2
  await page.evaluate(() => window.__close()); await set({ __rows: ROWS_B }); await page.evaluate(() => window.__open({ totalNum: 43, total: "43", fmt: "43 pts" }));
  ok(await waitFor(/Climb Bravo One/) && !/Climb Alpha/.test(await text()), "2: a second opening shows the second read's rows, never the first's");
  // 3
  await page.evaluate(() => window.__close()); await set({ __mode: "fail" }); await page.evaluate(() => window.__open());
  const failed = await waitFor(/Couldn’t load the climbs behind this number/, 8000);
  ok(failed && !/Climb (Alpha|Bravo)/.test(await text()) && /Try again/.test(await text()), "3: an opening whose read fails shows the error and Try again, never an earlier opening's rows");
  // 4
  await set({ __mode: "ok", __rows: ROWS_A }); await page.getByRole("button", { name: "Try again" }).click();
  ok(await waitFor(/Climb Alpha One/), "4: Try again reads afresh and shows the rows");
  // 5
  const before = await page.evaluate(() => window.__calls);
  await page.evaluate(() => { window.dispatchEvent(new Event("focus")); document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("online")); });
  await page.waitForTimeout(1200);
  const after = await page.evaluate(() => window.__calls);
  ok(after === before && /Climb Alpha One/.test(await text()), `5: visibilitychange (the focus signal) and online fire no read (${after - before}) and keep the list`);
  // 6
  await page.evaluate(() => window.__close()); await set({ __mode: "hang" }); await page.evaluate(() => window.__open());
  ok(await waitFor(/Loading climbs/) && !/Climb (Alpha|Bravo)/.test(await text()), "6: an opening whose read hangs shows loading, never an earlier opening's rows");
  // 9
  await page.evaluate(() => window.__close()); await page.waitForTimeout(200);
  const left = await page.evaluate(() => window.__qc.getQueryCache().findAll({ queryKey: ["rank_breakdown"] }).length);
  ok(left === 0, `9: closing a hung opening removes its query (${left} rank_breakdown queries left in the cache)`);
  // 7
  await page.evaluate(() => window.__close()); await set({ __mode: "ok", __rows: ROWS_A, __newer: 0 }); await page.evaluate(() => window.__open({ totalNum: 70 }));
  await waitFor(/Climb Alpha One/); await page.waitForTimeout(200);
  await page.evaluate(() => { window.dispatchEvent(new Event("focus")); window.dispatchEvent(new Event("online")); }); await page.waitForTimeout(800);
  ok((await page.evaluate(() => window.__newer)) === 1, `7: a total that differs from the row asks the board to re-read once (${await page.evaluate(() => window.__newer)})`);
  // 8
  await page.evaluate(() => window.__close()); await set({ __boardBehind: true }); await page.evaluate(() => window.__open({ totalNum: 70 }));
  ok(await waitFor(/its row may be behind/), "8: when the board's re-read failed, the sheet says the row may be behind");
  ok(errs.length === 0, "no page errors" + (errs.length ? ": " + errs.join(" | ") : ""));
} catch (e) {
  ok(false, "threw: " + e.message.split("\n")[0]);
} finally {
  await browser.close().catch(() => {});
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(fails ? `\nprobe-ranks-sheet-states: ${fails} failed.` : "\nprobe-ranks-sheet-states: all ok");
process.exit(fails ? 1 : 0);
