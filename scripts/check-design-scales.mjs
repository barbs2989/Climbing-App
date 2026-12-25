#!/usr/bin/env node
// check:design-scales — every screen picks its text sizes, corners and spacing from ONE scale.
//
// Owner note, 2026-12-25: "Make sure every page uses the exact same color palette, font sizes,
// button styles, and card spacing so the app looks cohesive and professionally designed."
// The audit behind this guard found 36 text sizes (2,000 of them fractional: 11.5, 12.5, 13.5),
// chips drawn with five corner radii (14, 16, 18, 20, 22), and margins that had never been put
// on the spacing scale at all (6, 10, 14, 9, 7, 5). One pass snapped them; the earlier radius
// and spacing pass (#4150) had no guard, and about 90 off-scale corners grew back in three
// weeks. This is that guard.
//
// It reads every inline style object in the app with a parser (never a regex over a dense line)
// and checks three things:
//   TEXT     a fontSize from 10 to 18 is one of lib/scale.js's steps: 10 11 12 13 14 16 18.
//            Display sizes (19 and up: titles, glyphs, the wordmark) and chart labels under 10
//            are not policed. Text inside an <svg> is in the drawing's own units.
//   CORNERS  a borderRadius is 0 1 2 (bars), 4 (stamps), 8 (controls), 12 (cards), 16 (pop-ups
//            and sheets), 20 (chips), 999 or "50%" - or the box is a pill or a circle whose
//            width or height is written in the same style (radius at least 45% of it).
//   SPACING  a padding, margin or gap is not 5 6 7 9 10 11 13 14 15 17 18 or 19 px: the scale
//            is 4 8 12 16 24 (1-3px nudges and 20 are left alone). A NEGATIVE margin is an offset,
//            not spacing (it centres a pin on its point, overlaps two avatars, or cancels a
//            padding), so it is never policed: snapping -14 on a 28px pin moved it off its spot.
// What it CANNOT see: a size passed in through a variable or a prop, a style built from a
// template string, CSS in index.html, and whether two values that are both on the scale look
// right together. It is a floor, not a design review.
//
// ALLOWED holds the few deliberate exceptions, as a count per file: the count may fall, never
// rise. A text field keeps a 9px padding where shrinking it would shrink a tap target.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "@babel/parser";
import _traverse from "@babel/traverse";

const traverse = _traverse.default || _traverse;
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const TEXT = new Set([10, 11, 12, 13, 14, 16, 18]);
const CORNERS = new Set([0, 1, 2, 4, 8, 12, 16, 20, 999]);
const OFF_SPACING = new Set([5, 6, 7, 9, 10, 11, 13, 14, 15, 17, 18, 19]);
const SVG = new Set(["svg", "g", "text", "tspan", "textPath", "circle", "rect", "path", "line", "polyline", "polygon", "ellipse"]);

// file -> how many findings it may still hold. Lower a number when you fix one; never raise it.
const ALLOWED = JSON.parse(fs.readFileSync(new URL("./lib/design-scales-allowed.json", import.meta.url), "utf8"));

const list = (dir) => fs.readdirSync(ROOT + dir).filter((f) => /\.(jsx?|tsx?)$/.test(f)).map((f) => dir + "/" + f);
const files = ["ClimbMatch.jsx", "ClimbMatchCore.jsx", "RouteDetail.jsx", "EnrichmentPanels.jsx", ...list("lib"), ...list("src/components")];
if (files.length < 300) {
  console.error(`check:design-scales FAILED — only ${files.length} app file(s) found; a broken walk, not a small app.`);
  process.exit(1);
}

const num = (n) => (n && n.type === "NumericLiteral" ? n.value : null);
const leaves = (v, out = []) => {
  if (!v) return out;
  if (v.type === "ConditionalExpression") { leaves(v.consequent, out); leaves(v.alternate, out); }
  else if (v.type === "LogicalExpression") { leaves(v.left, out); leaves(v.right, out); }
  else if (v.type === "NumericLiteral" || v.type === "StringLiteral") out.push(v);
  return out;
};

const found = {}; // file -> [message]
let styles = 0;
for (const f of files) {
  const src = fs.readFileSync(ROOT + f, "utf8");
  let ast;
  try { ast = parse(src, { sourceType: "module", plugins: ["jsx", "typescript"] }); }
  catch (e) { console.error(`check:design-scales FAILED — could not parse ${f}: ${e.message}`); process.exit(1); }
  const hit = (loc, msg) => (found[f] ??= []).push(`${f}:${loc.start.line}  ${msg}`);
  traverse(ast, {
    ObjectProperty(p) {
      const k = p.node.key.name || p.node.key.value;
      if (typeof k !== "string") return;
      const el = p.findParent((x) => x.isJSXOpeningElement());
      if (el && SVG.has(el.node.name.name)) return;
      const props = {};
      for (const q of p.parent.properties || []) if (q.type === "ObjectProperty") props[q.key.name || q.key.value] = q.value;
      if (k === "fontSize") {
        styles++;
        for (const n of leaves(p.node.value)) {
          if (typeof n.value !== "number" || n.value < 10 || n.value > 18) continue;
          if (!TEXT.has(n.value)) hit(n.loc, `fontSize ${n.value} is not a step of the type scale (10 11 12 13 14 16 18)`);
        }
      } else if (k === "borderRadius") {
        const box = Math.min(num(props.height) ?? num(props.minHeight) ?? Infinity, num(props.width) ?? num(props.minWidth) ?? Infinity);
        for (const n of leaves(p.node.value)) {
          if (typeof n.value !== "number" || CORNERS.has(n.value)) continue;
          if (box < Infinity && n.value >= 0.45 * box) continue; // a pill or a circle
          hit(n.loc, `borderRadius ${n.value} is off the corner scale (4 stamp, 8 control, 12 card, 16 pop-up, 20 chip)`);
        }
      } else if (/^(padding|margin)/.test(k) || k === "gap" || k === "rowGap" || k === "columnGap") {
        for (const n of leaves(p.node.value)) {
          const vals = typeof n.value === "number" ? [n.value]
            : /^(-?[\d.]+(px)?|auto)(\s+(-?[\d.]+(px)?|auto))*$/.test(n.value) ? n.value.split(/\s+/).map(parseFloat).filter((x) => !Number.isNaN(x)) : [];
          for (const v of vals) if (v >= 0 && OFF_SPACING.has(v)) { hit(n.loc, `${k} ${v} is off the spacing scale (4 8 12 16 24)`); break; }
        }
      }
    },
  });
}
if (styles < 3000) {
  console.error(`check:design-scales FAILED — only ${styles} fontSize declaration(s) read; the walk is broken, not the app tidy.`);
  process.exit(1);
}

if (process.argv.includes("--write-allowed")) {
  const next = Object.fromEntries(Object.entries(found).sort().map(([f, a]) => [f, a.length]));
  fs.writeFileSync(new URL("./lib/design-scales-allowed.json", import.meta.url), JSON.stringify(next, null, 1) + "\n");
  console.log(`check:design-scales — wrote ${Object.keys(next).length} allowance(s).`);
  process.exit(0);
}

const over = [], slack = [];
for (const [f, a] of Object.entries(found)) if (a.length > (ALLOWED[f] || 0)) over.push({ f, a, cap: ALLOWED[f] || 0 });
for (const [f, cap] of Object.entries(ALLOWED)) if ((found[f] || []).length < cap) slack.push(`${f}: allowed ${cap}, holds ${(found[f] || []).length}`);
if (over.length) {
  console.error(`check:design-scales FAILED — ${over.length} file(s) hold more off-scale values than they are allowed.\n`);
  for (const { f, a, cap } of over) console.error(`${f} (allowed ${cap}, found ${a.length}):\n  ` + a.join("\n  ") + "\n");
  console.error("Pick the value from the scale (lib/scale.js). A pill or a circle passes when its width or height is written in the same style.");
  process.exit(1);
}
if (slack.length) {
  console.error("check:design-scales FAILED — an allowance is higher than what the file holds; lower it in scripts/lib/design-scales-allowed.json so it cannot grow back:\n  " + slack.join("\n  "));
  process.exit(1);
}
const kept = Object.values(ALLOWED).reduce((a, b) => a + b, 0);
console.log(`check:design-scales OK — ${files.length} app files, ${styles} text sizes on the type scale; corners and spacing on their scales (${kept} recorded exception(s) in ${Object.keys(ALLOWED).length} file(s)).`);
