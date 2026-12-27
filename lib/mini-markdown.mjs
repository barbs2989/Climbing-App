// A SMALL, SAFE READER of the markdown that the docs/system pages use (docs/system/README.md): headings, paragraphs,
// lists two levels deep, tables, fenced and indented code, and `code` and **bold** inside a line.
//
// It returns plain data, never HTML. The Review desk draws that data with React elements (review/SystemPage.jsx), so
// nothing written in a page can become markup or a link. It runs in Node too: `check:system-map` reads every page
// through it, so a page the desk could not draw fails the build, not the owner's screen.

/** One line of text as pieces: [{ t: "text" | "code" | "bold", v }]. A link keeps its words and loses its address. */
export function inline(text) {
  const out = [];
  const push = (t, v) => { if (!v) return; const last = out[out.length - 1]; if (last && last.t === t && t === "text") last.v += v; else out.push({ t, v }); };
  const plain = (s) => {
    s = s.replace(/\[([^\]]+)\]\((?:[^()\s]|\([^()]*\))+\)/g, "$1");
    const parts = s.split("**");
    // an odd number of pieces means every ** has its partner; otherwise the stars are just stars
    if (parts.length % 2 === 0) { push("text", s); return; }
    parts.forEach((p, i) => push(i % 2 ? "bold" : "text", p));
  };
  const parts = String(text == null ? "" : text).split("`");
  if (parts.length % 2 === 0) { plain(String(text)); return out; }
  parts.forEach((p, i) => (i % 2 ? push("code", p) : plain(p)));
  return out;
}

// a | inside `code`, or written \|, is part of the cell and not the end of it
const cells = (line) => {
  const s = line.trim().replace(/^\|/, "").replace(/\|$/, ""), out = [];
  let cur = "", code = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "`") code = !code;
    if (ch === "\\" && s[i + 1] === "|") { cur += "|"; i++; continue; }
    if (ch === "|" && !code) { out.push(cur.trim()); cur = ""; continue; }
    cur += ch;
  }
  out.push(cur.trim());
  return out;
};
const isRule = (line) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);
const ITEM = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/;

/** The page as blocks: h (level, text), p (text), ul / ol (items: [{ text, sub: [text] }]; ol has start), table (head, rows), code (text). */
export function blocks(md) {
  const lines = String(md == null ? "" : md).replace(/\r\n?/g, "\n").split("\n"), out = [];
  let para = null, list = null;
  const endPara = () => { if (para) { out.push({ k: "p", text: para.join(" ") }); para = null; } };
  const end = () => { endPara(); list = null; };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      end();
      const buf = []; i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
      out.push({ k: "code", text: buf.join("\n") });
      continue;
    }
    if (!line.trim()) { endPara(); continue; }
    const h = /^(#{1,4})\s+(.*?)\s*#*\s*$/.exec(line);
    if (h) { end(); out.push({ k: "h", level: h[1].length, text: h[2] }); continue; }
    if (/^\s*\|/.test(line) && i + 1 < lines.length && isRule(lines[i + 1])) {
      end();
      const head = cells(line), rows = []; i += 2;
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(cells(lines[i++]));
      i--;
      out.push({ k: "table", head, rows });
      continue;
    }
    const it = ITEM.exec(line);
    if (it) {
      endPara();
      const ordered = /^\s*\d/.test(line), deep = it[1].length >= 2 && list && list.items.length;
      if (deep) { list.items[list.items.length - 1].sub.push(it[2]); list.at = "sub"; continue; }
      if (!list || list.k !== (ordered ? "ol" : "ul")) {
        list = { k: ordered ? "ol" : "ul", items: [], at: "item" };
        // a numbered list that a table or a paragraph interrupted carries on from the number it was written with
        if (ordered) list.start = parseInt(line.trim(), 10) || 1;
        out.push(list);
      }
      list.items.push({ text: it[2], sub: [] }); list.at = "item";
      continue;
    }
    if (list && /^\s{2,}\S/.test(line) && !para) {
      // a line that carries on the item above it
      const last = list.items[list.items.length - 1];
      if (list.at === "sub" && last.sub.length) last.sub[last.sub.length - 1] += " " + line.trim(); else last.text += " " + line.trim();
      continue;
    }
    if (/^ {4,}\S/.test(line) && !para) {
      end();
      const buf = [];
      while (i < lines.length && (/^ {4,}/.test(lines[i]) || (!lines[i].trim() && i + 1 < lines.length && /^ {4,}\S/.test(lines[i + 1])))) buf.push(lines[i++].replace(/^ {4}/, ""));
      i--;
      out.push({ k: "code", text: buf.join("\n").replace(/\s+$/, "") });
      continue;
    }
    list = null;
    (para = para || []).push(line.trim());
  }
  end();
  for (const b of out) if (b.k === "ul" || b.k === "ol") delete b.at;
  return out;
}

/** A page split at its `## ` headings: { title, intro: blocks, sections: [{ head, blocks }] }. */
export function pageOf(md) {
  const all = blocks(md), page = { title: "", intro: [], sections: [] };
  let cur = null;
  for (const b of all) {
    if (b.k === "h" && b.level === 1 && !page.title && !cur) { page.title = b.text; continue; }
    if (b.k === "h" && b.level === 2) { cur = { head: b.text, blocks: [] }; page.sections.push(cur); continue; }
    (cur ? cur.blocks : page.intro).push(b);
  }
  return page;
}
