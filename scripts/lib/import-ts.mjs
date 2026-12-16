// importTs(url) — import a TypeScript module (an edge function's _shared/*.ts) from a guard, on ANY Node.
//
// Node 22.18+ loads a .ts file itself (type stripping), which is what CI runs. Older Node throws
// ERR_UNKNOWN_FILE_EXTENSION at LINK time, so a static `import ... from "x.ts"` failed the whole guard
// before it checked anything, and `npm run build` went red on every machine still on Node 20 or early 22.
// So: try the native import first; only when Node refuses the extension, transpile the file with the
// project's own TypeScript (types erased, nothing else changed) into a temp .mjs and import that.
//
// The fallback handles a SELF-CONTAINED module only: a relative import inside the .ts would point into
// the temp dir. It refuses one by name rather than failing somewhere confusing.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { fileHref } from "./file-href.mjs";

/** @param {URL} url the .ts file, as new URL("../x.ts", import.meta.url) */
export async function importTs(url) {
  try {
    return await import(fileHref(url.href));
  } catch (e) {
    if (e?.code !== "ERR_UNKNOWN_FILE_EXTENSION") throw e;
  }
  const file = fileURLToPath(url);
  const src = readFileSync(file, "utf8");
  if (/^\s*(import|export)\b[^;]*\bfrom\s*["']\.{1,2}\//m.test(src)) {
    throw new Error(`importTs: ${file} imports a relative module, which the Node 20 fallback cannot follow; run on Node 22.18+`);
  }
  const ts = (await import("typescript")).default;
  const out = ts.transpileModule(src, {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, verbatimModuleSyntax: false },
  }).outputText;
  const dir = mkdtempSync(join(tmpdir(), "import-ts-"));
  const mjs = join(dir, "module.mjs");
  writeFileSync(mjs, out);
  try { return await import(pathToFileURL(mjs).href); } finally { rmSync(dir, { recursive: true, force: true }); }
}
