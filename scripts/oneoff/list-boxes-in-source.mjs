// Lists every element in the given files whose inline style draws a box (an outline, or a card fill, with rounded
// corners), read from the source: for the pop-ups probe-pages-look.mjs cannot open from sample data. Each line names the
// pop-up it sits in (the nearest role="dialog" aria-label above it) and the source text that follows it.
//   node scripts/oneoff/list-boxes-in-source.mjs [--dialog "Past crews,Share post"] file [file…]
import { parse } from "@babel/parser";
import { readFileSync } from "node:fs";
const a = process.argv.slice(2), di = a.indexOf("--dialog"), ONLY = di < 0 ? null : a.splice(di, 2)[1].split(",");
for (const file of a) {
  const src = readFileSync(file, "utf8"), ast = parse(src, { sourceType: "module", plugins: ["jsx", ...(/\.tsx?$/.test(file) ? ["typescript"] : [])], errorRecovery: true });
  const out = [];
  (function walk(n, dlg) {
    if (!n || typeof n.type !== "string") return;
    if (n.type === "JSXElement") {
      const o = n.openingElement, at = k => o.attributes.find(x => x.type === "JSXAttribute" && x.name.name === k);
      const lab = at("aria-label"), isDlg = at("role") && at("role").value && at("role").value.value === "dialog";
      if (isDlg) dlg = lab && lab.value ? (lab.value.value || src.slice(lab.value.start, lab.value.end).slice(0, 40)) : "(dialog)";
    }
    if (n.type === "JSXOpeningElement" && n.name.type === "JSXIdentifier") {
      const st = n.attributes.find(x => x.type === "JSXAttribute" && x.name.name === "style"), o = st && st.value && st.value.expression;
      if (o && o.type === "ObjectExpression") {
        const P = {}; for (const p of o.properties) if (p.type === "ObjectProperty" && !p.computed) P[p.key.name || p.key.value] = src.slice(p.value.start, p.value.end);
        const edge = P.border && !/^"?none"?$|^0$/.test(P.border), fill = P.background && /C\.(card|surface|raised|cardAlt|bgAlt|panel|field|chip)/.test(P.background);
        if ((edge || fill) && (P.borderRadius || P.boxShadow) && (!ONLY || ONLY.some(d => (dlg || "").includes(d)))) out.push(`${file}:${n.loc.start.line}:${n.loc.start.column} [${dlg || "-"}] <${n.name.name}> border=${(P.border || "-").slice(0, 60)} bg=${(P.background || "-").slice(0, 40)} r=${P.borderRadius || "-"} pad=${P.padding || "-"} | ${src.slice(n.end, n.end + 70).replace(/\s+/g, " ")}`);
      }
    }
    for (const k in n) { if (k === "loc") continue; const v = n[k]; if (Array.isArray(v)) v.forEach(x => walk(x, dlg)); else if (v && typeof v === "object") walk(v, dlg); }
  })(ast.program, null);
  console.log(`== ${file} (${out.length})`); out.forEach(l => console.log(l));
}
