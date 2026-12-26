// Round 5 (web research): make a web-researched draft checkable by the same validators as the saved-text rounds.
// For every route in the draft: each review.sources URL must have a saved page text (review.source_texts[url], a file
// of 150+ words under $PITCH_WEB_DIR/src/); those are joined into $PITCH_WEB_DIR/<id>.txt, the route's context file
// gains source_url / source_text_path, and the draft's source_texts point every URL at the joined file.
// A route with an unreadable or missing source text is REMOVED from the draft into skip_reasons (nothing unchecked ships).
// Usage: node audits/pitch-gap/web-ctx.mjs drafts/w001.json
import fs from "fs";
import os from "os";
import path from "path";
const DIR = process.env.PITCH_WEB_DIR || path.join(os.homedir(), "dev/mp-data/_mp/_pitchweb");
for (const f of process.argv.slice(2)) {
  const d = JSON.parse(fs.readFileSync(f, "utf8")); d.skip_reasons ||= {};
  let kept = 0;
  for (const [id, e] of Object.entries(d)) {
    if (id === "skip_reasons") continue;
    const cp = path.join(DIR, "ctx", id + ".json");
    const drop = (why) => { delete d[id]; d.skip_reasons[id] = why; console.log(`  dropped ${id}: ${why}`); };
    if (!fs.existsSync(cp)) { drop("not in the web worklist"); continue; }
    const r = e.review || {}, urls = (r.sources || []).filter((u) => /^https?:\/\//.test(u));
    if (!urls.length) { drop("no source URL"); continue; }
    const joined = path.join(DIR, id + ".txt");
    const parts = [];
    for (const u of urls) {
      const p = (r.source_texts || {})[u];
      if (p === joined && fs.existsSync(joined)) { parts.length = 0; parts.push(fs.readFileSync(joined, "utf8")); break; }
      if (!p || !fs.existsSync(p)) { parts.length = 0; break; }
      const t = fs.readFileSync(p, "utf8");
      if (t.split(/\s+/).length < 150) { parts.length = 0; break; }
      parts.push(`=== ${u} ===\n${t}`);
    }
    if (!parts.length) { drop("a source page has no saved text"); continue; }
    fs.writeFileSync(joined, parts.join("\n\n"));
    const c = JSON.parse(fs.readFileSync(cp, "utf8"));
    c.source_url = urls[0]; c.source_text_path = joined;
    fs.writeFileSync(cp, JSON.stringify(c, null, 1));
    r.sources = urls; r.source_texts = Object.fromEntries(urls.map((u) => [u, joined])); e.review = r;
    kept++;
  }
  fs.writeFileSync(f, JSON.stringify(d, null, 1));
  console.log(`${f}: ${kept} routes checkable`);
}
