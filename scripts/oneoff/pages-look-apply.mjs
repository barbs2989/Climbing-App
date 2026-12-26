// Applies the page-by-page look where probe-pages-look.mjs says each box is drawn (its marks.json: a class and the
// source line and column of the element). It rewrites that element's inline style and nothing else, and it REFUSES what
// it cannot read plainly (a style that is a variable or a spread, an edge or fill chosen by a condition): those are
// printed for a hand edit. Previews unless --apply.
//   node scripts/oneoff/pages-look-apply.mjs marks.json [--apply] [--only screen,screen] [--skip file,file]
import { parse } from "@babel/parser";
import { readFileSync, writeFileSync } from "node:fs";
const args = process.argv.slice(2), APPLY = args.includes("--apply"), opt = k => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1].split(","); };
const ONLY = opt("--only"), SKIP = opt("--skip") || [], marks = JSON.parse(readFileSync(args[0], "utf8"));
const RULE = '"1px solid "+C.borderLight';
// Never touched from another screen's marks: Home, Climbs, Log a climb (owner).
const PROTECTED = /LogAscent|TripReport\.jsx|TodayTab|NextClimbCard|DbAreaBrowser|ClimbsTab|SetupClimb/;
// --seen old-marks.json: a box the earlier pass already read on the same screen and left as it is stays as it is.
const SEEN = new Set(); if (opt("--seen")) for (const [screen, m] of Object.entries(JSON.parse(readFileSync(opt("--seen")[0], "utf8")))) for (const k of m.marks) if (k.at) SEEN.add(screen + "|" + k.at[0] + "|" + k.text.slice(0, 14));
// Left out on purpose: a small capital label is a field's label in a pop-up, not a section heading; one link button on its
// own line is a button (owner: keep buttons); the Conditions tab has its own newer look (#4884).
const LEAVE = (screen, k) => k.cls === "head" || k.cls === "rowbtn" || /conditions$/.test(screen) && !/^pop-/.test(screen) || k.cls === "inset" && !/^pop-/.test(screen) || /-failed$/.test(screen) || SEEN.has(screen + "|" + (k.at || [])[0] + "|" + k.text.slice(0, 14));
const want = new Map(); // file -> Map("line:col" -> { cls:Set, screens:Set, text })
for (const [screen, m] of Object.entries(marks)) {
  if (ONLY && !ONLY.includes(screen)) continue; if (m.look === "keep") continue;
  for (const k of m.marks) { if (LEAVE(screen, k)) continue; if (!k.at || k.cls === "panel" || k.cls === "wrap" || k.cls === "label") continue; const [f, l, c] = k.at; if (PROTECTED.test(f) || SKIP.some(s => f.includes(s)) || /node_modules/.test(f)) continue; const by = want.get(f) || want.set(f, new Map()).get(f); const key = l + ":" + c; const e = by.get(key) || by.set(key, { cls: new Set(), screens: new Set(), text: k.text, tag: k.tag, keys: k.keys || "" }).get(key); e.cls.add(k.cls === "quiet" && m.look !== "b" ? "open" : k.cls); e.screens.add(screen); }
}
const plainEdge = v => /^(`1px (solid|dashed) \$\{C\.(border|borderLight|divider)\}`|"1px (solid|dashed) "\s*\+\s*C\.(border|borderLight|divider))$/.test(v.trim()) || /^"?none"?$/.test(v.trim());
const plainFill = v => /^C\.(card|surface|raised|cardAlt|bgAlt|panel|surfaceAlt)$/.test(v.trim()) || /^"(none|transparent)"$/.test(v.trim());
const sides = v => { // padding value source -> [t, r, b, l] numbers, or null
  const t = v.trim(); if (/^\d+$/.test(t)) return [+t, +t, +t, +t];
  const m = t.match(/^"([\d.px ]+)"$/); if (!m) return null; const n = m[1].trim().split(/\s+/).map(x => parseFloat(x)); if (n.some(isNaN)) return null;
  return n.length === 1 ? [n[0], n[0], n[0], n[0]] : n.length === 2 ? [n[0], n[1], n[0], n[1]] : n.length === 3 ? [n[0], n[1], n[2], n[1]] : n;
};
const pad = (t, b) => t === b ? (t ? `"${t}px 0"` : "0") : `"${t}px 0 ${b}px"`;
let done = 0, held = 0;
for (const [file, by] of want) {
  let src; try { src = readFileSync(file, "utf8"); } catch { console.log("HOLD  no such file", file); continue; }
  let ast; try { ast = parse(src, { sourceType: "module", plugins: ["jsx", ...(/\.tsx?$/.test(file) ? ["typescript"] : [])], errorRecovery: true }); } catch (e) { console.log("HOLD  cannot parse", file, e.message); continue; }
  // The dev server's line numbers run a fixed number of lines ahead of the file on disk (the same shift for every element
  // of a file), so the shift is worked out here: the one that puts the most marks on an element at their own column.
  const els = []; (function walk(n) { if (!n || typeof n.type !== "string") return; if (n.type === "JSXOpeningElement") els.push(n); for (const key in n) { if (key === "loc") continue; const v = n[key]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") walk(v); } })(ast.program);
  // The dev server's positions are not the file's: its lines run SHIFT ahead, and on a long line its column runs ahead by
  // however much the code before it grew. So an element is found on its line by its tag and by which style properties
  // the drawn element carries, and the nearest column settles a tie.
  const SHIFT = +(process.env.SHIFT || 19), kebab = k => k.replace(/[A-Z]/g, m => "-" + m.toLowerCase());
  const LONG = { padding: ["padding-top", "padding-right", "padding-bottom", "padding-left"], margin: ["margin-top", "margin-right", "margin-bottom", "margin-left"], border: ["border-top-width", "border-top-style", "border-top-color"], background: ["background-color", "background-image"], borderRadius: ["border-top-left-radius"], overflow: ["overflow-x"], gap: ["row-gap"], flex: ["flex-grow"], inset: ["top"], borderBottom: ["border-bottom-width"], borderTop: ["border-top-width"] };
  const keysOf = n => { const st = n.attributes.find(a => a.type === "JSXAttribute" && a.name.name === "style"), o = st && st.value && st.value.expression; if (!o || o.type !== "ObjectExpression") return null; return o.properties.filter(p => p.type === "ObjectProperty" && !p.computed).map(p => p.key.name || p.key.value); };
  const found = new Map();
  for (const [key, e] of by) {
    const [l, c] = key.split(":").map(Number), drawn = new Set(e.keys.split(",").filter(Boolean));
    const cands = els.filter(n => n.loc.start.line === l - SHIFT && n.name.type === "JSXIdentifier" && n.name.name.toUpperCase() === e.tag && n.loc.start.column <= c + 1);
    let best = null, bs = -1;
    for (const n of cands) { const ks = keysOf(n); let sc = 0.5; if (ks && drawn.size) { const hit = ks.filter(k => drawn.has(kebab(k)) || (LONG[k] || []).some(x => drawn.has(x))).length; sc = hit / Math.max(ks.length, 1) - Math.abs(ks.length - hit) * 0.02; } sc -= (c - n.loc.start.column) / 1e6; if (sc > bs) { bs = sc; best = n; } }
    if (best && (bs > 0.6 || cands.length === 1)) { const twin = [...found].find(([, n]) => n === best); if (twin) { const o = by.get(twin[0]); e.cls.forEach(x => o.cls.add(x)); e.screens.forEach(x => o.screens.add(x)); by.delete(key); } else found.set(key, best); }
  }
  if (found.size < by.size) console.log(`      ${file}: ${found.size} of ${by.size} marks placed`);
  const edits = []; let needFont = false;
  for (const [key, e] of by) {
    const el = found.get(key), cls = [...e.cls].join("+"), tag = `${file}:${key} [${cls}] (${[...e.screens].join(",")}) "${e.text.replace(/\n/g, " ")}"`;
    if (!el) { console.log("HOLD  no element at", tag); held++; continue; }
    const st = el.attributes.find(a => a.type === "JSXAttribute" && a.name.name === "style"), obj = st && st.value && st.value.expression;
    if (!obj || obj.type !== "ObjectExpression") { console.log("HOLD  style is not written inline", tag); held++; continue; }
    const P = {}; let spread = false; for (const p of obj.properties) { if (p.type !== "ObjectProperty" || p.computed) { spread = true; continue; } P[p.key.name || p.key.value] = p; }
    const val = k => P[k] ? src.slice(P[k].value.start, P[k].value.end) : null;
    const out = {}; // prop -> new source text, or null to delete
    const c = e.cls, head = c.has("head"), box = [...c].filter(x => x !== "head" && x !== "inset");
    if (head) { Object.assign(out, { fontFamily: "FONT_DISPLAY", fontSize: "18", fontWeight: "600", letterSpacing: "0.7", textTransform: '"uppercase"', color: "C.text", lineHeight: "1.2" }); needFont = true; }
    if (box.length > 1 && !(box.every(x => /^flat/.test(x)))) { console.log("HOLD  drawn two ways on different screens", tag); held++; continue; }
    const kind = box[0] ? (/^flat/.test(box[0]) ? (box.includes("flat-rule") ? "flat-rule" : "flat") : box[0]) : null;
    if (kind) {
      if (spread) { console.log("HOLD  style has a spread", tag); held++; continue; }
      const edge = val("border"), fill = val("background");
      if (!edge && !fill && !/^rowbtn/.test(kind)) { console.log("HOLD  the element found draws no box (wrong match?)", tag); held++; continue; }
      if (edge && !plainEdge(edge)) { console.log("HOLD  edge follows a condition", tag, "|", edge.slice(0, 90)); held++; continue; }
      if (kind === "quiet") { if (edge) out.border = null; if (P.boxShadow) out.boxShadow = null; if (!edge && !P.boxShadow) continue; }
      else {
        if (fill && !plainFill(fill)) { console.log("HOLD  fill follows a condition", tag, "|", fill.slice(0, 90)); held++; continue; }
        for (const k of ["background", "backgroundImage", "border", "borderRadius", "boxShadow", "overflow"]) if (P[k] && !(k === "overflow" && !/hidden/.test(val(k)))) out[k] = null;
        const isBtn = /^rowbtn/.test(kind); if (isBtn) { out.background = '"none"'; out.border = '"none"'; out.borderRadius = "0"; }
        const s = P.padding ? sides(val("padding")) : [0, 0, 0, 0];
        if (!s) { console.log("HOLD  padding not plain", tag, "|", val("padding")); held++; continue; }
        if (P.paddingLeft) out.paddingLeft = null; if (P.paddingRight) out.paddingRight = null;
        if (kind === "tile") { out.borderTop = RULE; out.padding = `"${s[0]}px 8px ${s[2]}px 0"`; }
        else if (kind === "open") { out.borderBottom = RULE; out.padding = pad(Math.min(s[0], 12), Math.max(s[2], 16)); }
        else if (kind === "flat-rule" || kind === "rowbtn-list") { out.borderBottom = RULE; out.padding = pad(s[0], s[2]); }
        else out.padding = pad(s[0], s[2]);
        if (isBtn) { out.borderBottom = RULE; }
      }
    } else if (c.has("inset")) { const s = P.padding && sides(val("padding")); if (!s || spread) { console.log("HOLD  inset padding not plain", tag); held++; continue; } out.padding = pad(s[0], s[2]); }
    // write: replace or delete existing props, append new ones
    const add = [];
    for (const [k, v] of Object.entries(out)) {
      const p = P[k];
      if (p && v === null) { let a = p.start, b = p.end; if (src[b] === ",") b++; else { let i = a - 1; while (/\s/.test(src[i])) i--; if (src[i] === ",") a = i; } edits.push([a, b, ""]); }
      else if (p) edits.push([p.value.start, p.value.end, v]);
      else if (v !== null) add.push(k + ":" + v);
    }
    if (add.length) edits.push([obj.start + 1, obj.start + 1, add.join(",") + (obj.properties.length ? "," : "")]);
    done++; console.log("edit ", tag);
  }
  if (!edits.length) continue;
  edits.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  for (let i = 1; i < edits.length; i++) if (edits[i][1] - edits[i - 1][0] === 1) edits[i][1]--; /* two removals met at one comma */
  for (let i = 1; i < edits.length; i++) if (edits[i][1] > edits[i - 1][0]) { console.log("HOLD  overlapping edits in", file); edits.length = 0; break; }
  for (const [a, b, t] of edits) src = src.slice(0, a) + t + src.slice(b);
  if (needFont && !/FONT_DISPLAY\s*[,}]/.test(src.split("\n").filter(l => /^import /.test(l)).join("\n"))) { const up = file.split("/").length - 1, rel = file.startsWith("lib/") ? "./fonts.js" : "../".repeat(up) + "lib/fonts.js"; const lines = src.split("\n"); let at = 0; lines.forEach((l, i) => { if (/^import /.test(l)) at = i + 1; }); lines.splice(at, 0, `import { FONT_DISPLAY } from "${up ? rel : "./lib/fonts.js"}";`); src = lines.join("\n"); }
  if (APPLY) writeFileSync(file, src);
}
console.log(`${done} element(s) ${APPLY ? "rewritten" : "would be rewritten"}, ${held} held for a hand edit`);
