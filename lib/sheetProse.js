import { escHtml } from "../ClimbMatchCore.jsx";

/* The prose of every printed sheet (the route sheet and the crag guide). The approach and descent can carry the edit sheet's formatting (renderProse's markdown: **bold**, _italic_,
   ~~struck~~, "- " / "1. " / "> " lines). Printed as HTML, every character escaped first, so a marker prints as
   its formatting and never as asterisks, and nothing stored can become markup. A line break is a paragraph. */
const inl = (s) => escHtml(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/~~([^~]+)~~/g, "<s>$1</s>").replace(/(^|[\s(])_([^_]+)_(?=$|[\s.,;:!?)])/g, "$1<i>$2</i>");
export const para = (t) => {
  const out = [];
  let list = null;
  const close = () => { if (list) { out.push("<" + list.tag + ">" + list.items.join("") + "</" + list.tag + ">"); list = null; } };
  String(t || "").split("\n").forEach((line) => {
    const m = /^\s*([-•]|\d+[.)]|>)\s+(.*)/.exec(line);
    if (m) {
      const tag = m[1] === ">" ? "blockquote" : /\d/.test(m[1]) ? "ol" : "ul";
      if (!list || list.tag !== tag) { close(); list = { tag, items: [] }; }
      list.items.push(tag === "blockquote" ? "<div>" + inl(m[2]) + "</div>" : "<li>" + inl(m[2]) + "</li>");
    } else { close(); if (line.trim()) out.push("<p>" + inl(line.trim()) + "</p>"); }
  });
  close();
  return out.join("");
};
