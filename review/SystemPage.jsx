// HOW IT WORKS: the page of one part of the System map (owner, 2026-12-26: "document on the chart how everything
// works, even the smallest details"). Each part has docs/system/<part id>.md, written from the code;
// `check:system-map` fails the build when a part has none, when a section is missing, or when the page does not name
// something the map says the part holds. The same pages are what the agent team reads before it changes a part and
// what the team's reader compares with the code.
//
// A page is fetched only when its part is opened (one small file each), and drawn from plain data by
// lib/mini-markdown.mjs: nothing written in a page becomes markup or a link.
import { useEffect, useState } from "react";
import { pageOf, inline } from "../lib/mini-markdown.mjs";
import { C } from "../ClimbMatchCore";

const PAGES = import.meta.glob(["../docs/system/*.md", "!../docs/system/README.md"], { query: "?raw", import: "default" });
const loaderOf = (id) => PAGES["../docs/system/" + id + ".md"];

const TEXT = { fontSize: 12.5, lineHeight: 1.55, color: C.textSub, overflowWrap: "anywhere" };

function Line({ text }) {
  return inline(text).map((p, i) => p.t === "code"
    ? <code key={i} style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 11.5, color: C.text, background: C.surface, border: "1px solid " + C.borderLight, borderRadius: 4, padding: "0 4px" }}>{p.v}</code>
    : p.t === "bold" ? <b key={i} style={{ color: C.text }}>{p.v}</b> : <span key={i}>{p.v}</span>);
}

function Block({ b }) {
  if (b.k === "h") return <h4 style={{ fontSize: 12.5, fontWeight: 700, color: C.text, margin: "12px 0 0" }}><Line text={b.text} /></h4>;
  if (b.k === "p") return <p style={{ ...TEXT, margin: "8px 0 0" }}><Line text={b.text} /></p>;
  if (b.k === "code") return <pre style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 11.5, lineHeight: 1.5, color: C.text, background: C.surface, border: "1px solid " + C.borderLight, borderRadius: 8, padding: "8px 10px", margin: "8px 0 0", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{b.text}</pre>;
  if (b.k === "ul" || b.k === "ol") {
    const List = b.k;
    return <List start={b.k === "ol" && b.start > 1 ? b.start : undefined} style={{ ...TEXT, margin: "8px 0 0", paddingLeft: 20 }}>{b.items.map((it, i) => <li key={i} style={{ marginTop: i ? 4 : 0 }}>
      <Line text={it.text} />
      {it.sub.length ? <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>{it.sub.map((s, j) => <li key={j} style={{ marginTop: j ? 2 : 0 }}><Line text={s} /></li>)}</ul> : null}
    </li>)}</List>;
  }
  if (b.k === "table") return <div style={{ overflowX: "auto", margin: "8px 0 0" }}><table style={{ borderCollapse: "collapse", width: "100%", ...TEXT }}>
    <thead><tr>{b.head.map((h, i) => <th key={i} scope="col" style={{ textAlign: "left", fontWeight: 700, color: C.text, borderBottom: "1px solid " + C.border, padding: "4px 8px 4px 0", verticalAlign: "top" }}><Line text={h} /></th>)}</tr></thead>
    <tbody>{b.rows.map((r, i) => <tr key={i}>{b.head.map((_, j) => <td key={j} style={{ borderBottom: "1px solid " + C.borderLight, padding: "4px 8px 4px 0", verticalAlign: "top" }}><Line text={r[j] || ""} /></td>)}</tr>)}</tbody>
  </table></div>;
  return null;
}

/** @param {{ partId: string, label: string }} props */
export default function SystemPage({ partId, label }) {
  // what has been fetched, by part id: the text, or false when it could not be read
  const [got, setGot] = useState({});
  const [openHead, setOpenHead] = useState({});
  const load = loaderOf(partId), have = got[partId];
  useEffect(() => {
    if (!load || have !== undefined) return undefined;
    let off = false;
    load().then((text) => { if (!off) setGot((g) => ({ ...g, [partId]: String(text) })); }, () => { if (!off) setGot((g) => ({ ...g, [partId]: false })); });
    return () => { off = true; };
  }, [partId, load, have]);
  const retry = () => setGot((g) => { const n = { ...g }; delete n[partId]; return n; });
  const page = typeof have === "string" ? pageOf(have) : null;
  // the first section is open until the owner opens or closes one for this part
  const isOpen = (head, i) => { const k = partId + "|" + head; return k in openHead ? openHead[k] : i === 0; };
  return <section aria-label={"How " + label + " works"} style={{ marginTop: 14, borderTop: "1px solid " + C.borderLight, paddingTop: 12 }}>
    <h3 style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.4, color: C.textMuted, margin: 0 }}>HOW IT WORKS</h3>
    {!load ? <p style={{ ...TEXT, margin: "6px 0 0" }}>This part has no page yet.</p>
      : have === undefined ? <p role="status" style={{ ...TEXT, margin: "6px 0 0" }}>Loading the page…</p>
      : have === false ? <p role="alert" style={{ ...TEXT, margin: "6px 0 0", color: C.amber }}>The page could not be loaded. <button onClick={retry} style={{ font: "inherit", color: C.blue, background: "none", border: "none", padding: 0, cursor: "pointer", textDecoration: "underline" }}>Try again</button></p>
      : <>
        {page.intro.map((b, i) => <Block key={i} b={b} />)}
        {page.sections.map((s, i) => { const on = isOpen(s.head, i); return <div key={s.head} style={{ marginTop: 10, border: "1px solid " + C.borderLight, borderRadius: 8 }}>
          <button aria-expanded={on} onClick={() => setOpenHead((o) => ({ ...o, [partId + "|" + s.head]: !on }))}
            style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, textAlign: "left", font: "inherit", fontSize: 12.5, fontWeight: 700, color: C.text, background: "none", border: "none", padding: "8px 10px", cursor: "pointer" }}>
            <span>{s.head}</span><span aria-hidden="true" style={{ flexShrink: 0, fontSize: 11.5, fontWeight: 400, color: C.textMuted }}>{on ? "Hide" : "Show"}</span>
          </button>
          {on ? <div style={{ padding: "0 10px 10px" }}>{s.blocks.map((b, j) => <Block key={j} b={b} />)}</div> : null}
        </div>; })}
      </>}
  </section>;
}
