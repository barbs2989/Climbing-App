// scripts/lib/popup-frame.mjs — shows a guard the full-screen layer inside every <PopupFrame>.
//
// The overlay guards find a pop-up by the style written on its <div>. src/components/PopupFrame.tsx holds that style
// now, so a guard reading `<PopupFrame kind="sheet" z={9600}` would see nothing. This writes the div back, style and all,
// before the guard parses the text, reading the four styles OUT OF the component so the two cannot drift. It throws on a
// use it cannot expand: a pop-up no guard can see must be a failure, never a quiet pass.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "src", "components", "PopupFrame.tsx");
const own = fs.readFileSync(HOME, "utf8");
const STYLE = {};
for (const m of own.matchAll(/^const (page|column|sheet|card) = \([^\n]*?\): CSSProperties => \(\{ (.*) \}\);$/gm)) STYLE[m[1]] = m[2];
if (Object.keys(STYLE).length !== 4) throw new Error("popup-frame: could not read the four styles out of src/components/PopupFrame.tsx");

const OPEN = /<PopupFrame C=\{C\} kind="(page|column|sheet|card)" z=\{(\w+)\}(?: padding=(?:"([^"]*)"|\{(\w+)\}))?/g;

/** @param {string} src @param {string} [where] a name for the error */
export function expandPopupFrames(src, where = "a file") {
  if (!src.includes("<PopupFrame")) return src;
  const uses = src.split("<PopupFrame").length - 1;
  let n = 0;
  const out = src.replace(OPEN, (_, kind, z, words, value) => {
    n++;
    const s = STYLE[kind].replace(/zIndex: z\b/, "zIndex: " + z).replace(/padding\b(?=,)/, "padding: " + (words !== undefined ? JSON.stringify(words) : value ?? "undefined"));
    return "<div style={{" + s.replace(/([:,]) /g, "$1") + "}}";
  }).replace(/<\/PopupFrame>/g, "</div>");
  if (n !== uses) throw new Error(`popup-frame: ${uses - n} <PopupFrame> in ${where} could not be read. Write it as <PopupFrame C={C} kind="…" z={…} padding="…" …>, in that order.`);
  return out;
}
