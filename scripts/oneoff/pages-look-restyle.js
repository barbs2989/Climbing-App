// THE TWO LOOKS of the page-by-page mock-ups (2026-12-25), decided on the drawn page. probe-pages-look.mjs runs it dry
// to learn which source line draws each box. Runs inside the page. look: "a" open rows, "b" one quiet card per section, "c" open rows with the brand marks.
// opts: per-page tweaks { keep:[css], drop:[css], noHead:bool }
window.__restyle = function (look, opts) {
  opts = opts || {};
  const T = { text: "#f1ede6", sub: "#c9c1b5", muted: "#a69d90", orange: "#ff8a3d", rule: "#3a352f", card: "#1d1b18", bg: "#12110f" };
  const DISPLAY = '"Barlow Condensed","Arial Narrow",system-ui,sans-serif', MONO = '"IBM Plex Mono",ui-monospace,Menlo,monospace';
  const marks = [];
  const where = el => { const k = Object.keys(el).find(x => x.startsWith("__reactFiber$")), s = k && el[k] && el[k]._debugSource; return s ? [String(s.fileName).replace(/^.*Climbing-App\/(?:\.claude\/worktrees\/[^/]+\/)?/, ""), s.lineNumber, s.columnNumber] : null; };
  const mark = (el, cls) => { const cs = getComputedStyle(el); marks.push({ cls, at: where(el), tag: el.tagName, keys: [...el.style].join(","), pad: [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map(parseFloat), text: (el.innerText || "").trim().slice(0, 40) }); };
  const set = (b, st) => { if (!opts.dry) Object.entries(st).forEach(([k, v]) => b.style.setProperty(k, v, "important")); };
  const clear = c => !c || c === "transparent" || /rgba\(.*, 0\)$/.test(c);
  const vw = innerWidth;
  const skip = el => el.closest("button,a,nav,header,footer,[role=banner],.leaflet-container,svg,label,[data-keep]") || (opts.keep || []).some(s => el.closest(s));
  const hue = c => { const [r, g, bl, al] = (c.match(/[\d.]+/g) || []).map(Number); return al !== 0 && Math.max(r, g, bl) - Math.min(r, g, bl) > 40; };
  const isBox = el => {
    if (!/^(DIV|SECTION|ARTICLE|LI|UL|DETAILS)$/.test(el.tagName) || skip(el)) return false;
    const r = el.getBoundingClientRect(); if (r.width < 110 || r.height < 44 || r.width > vw - 8) return false;
    const cs = getComputedStyle(el); if (cs.position === "fixed" || cs.position === "sticky" || cs.position === "absolute") return false;
    if (parseFloat(cs.borderTopLeftRadius) < 6 || parseFloat(cs.borderTopLeftRadius) > 24) return false;
    if (el.querySelector(":scope > .leaflet-container, :scope > canvas, :scope > img, :scope > textarea, :scope > input, :scope > [contenteditable]")) return false;
    if (el.isContentEditable || el.querySelector(":scope > select")) return false;
    if (hue(cs.borderTopColor) && parseFloat(cs.borderTopWidth) >= 1 || hue(cs.backgroundColor)) return false; /* a box in a state colour (new, ready, warning, picked) keeps its look */
    const edged = ["Top", "Left", "Right", "Bottom"].every(k => parseFloat(cs["border" + k + "Width"]) >= 1 && !clear(cs["border" + k + "Color"]));
    const filled = !clear(cs.backgroundColor) && cs.backgroundColor !== "rgb(18, 17, 15)";
    return edged || filled || cs.backgroundImage !== "none";
  };
  // opts.root "dialog": only the pop-up on top is read. Its own panel (the one surface a dimmed pop-up draws) is not a box.
  const dialogs = [...document.querySelectorAll("[role=dialog]")], root = opts.root === "dialog" ? dialogs[dialogs.length - 1] || document : document;
  const dimmed = root !== document && /rgba\(/.test(getComputedStyle(root).backgroundColor);
  if (dimmed) for (const k of root.children) mark(k, "panel");
  const all = [...root.querySelectorAll("div,section,article,li,ul,details")].filter(el => !(dimmed && el.parentElement === root) && isBox(el));
  // A box taller than two phone screens is the page's own wrapper, not a section: it goes in every look.
  const wraps = all.filter(b => b.getBoundingClientRect().height > (opts.wrap || 1500));
  wraps.forEach(b => mark(b, "wrap")); wraps.forEach(b => set(b, { background: "none", "background-image": "none", border: "none", "border-radius": "0", "box-shadow": "none", "padding-left": "0", "padding-right": "0" }));
  const boxes = all.filter(b => !wraps.includes(b));
  const inner = boxes.filter(b => boxes.some(o => o !== b && o.contains(b)));
  const outer = boxes.filter(b => !inner.includes(b));
  const flat = { background: "none", "background-image": "none", border: "none", "border-radius": "0", "box-shadow": "none", "padding-left": "0", "padding-right": "0" };
  const tile = b => { const p = b.parentElement, cs = getComputedStyle(p); return (cs.display === "grid" || (cs.display === "flex" && cs.flexDirection === "row")) && p.children.length > 1 && b.getBoundingClientRect().width < vw * 0.62; };
  for (const b of inner) {
    if (tile(b)) { mark(b, "tile"); set(b, { background: "none", "background-image": "none", border: "none", "border-radius": "0", "box-shadow": "none", "border-top": "1px solid " + T.rule, "padding-left": "0", "padding-right": "8px" }); continue; }
    set(b, flat);
    const sibs = [...b.parentElement.children].filter(x => inner.includes(x)); const ruled = sibs.length > 1 && b !== sibs[sibs.length - 1]; if (ruled) set(b, { "border-bottom": "1px solid " + T.rule }); mark(b, sibs.length > 1 ? "flat-rule" : "flat");
  }
  for (const b of outer) {
    if (look === "b") { mark(b, "quiet"); set(b, { border: "none", "background-image": "none", background: T.card, "box-shadow": "none", "border-radius": "12px" }); continue; }
    if (tile(b)) { mark(b, "tile"); set(b, { background: "none", "background-image": "none", border: "none", "border-radius": "0", "box-shadow": "none", "border-top": "1px solid " + T.rule, "padding-left": "0" }); continue; }
    mark(b, "open"); set(b, flat);
    const cs = getComputedStyle(b), dashed = false;
    set(b, { "border-bottom": "1px solid " + T.rule, "padding-top": Math.min(parseFloat(cs.paddingTop) || 0, 12) + "px", "padding-bottom": Math.max(parseFloat(cs.paddingBottom) || 0, 16) + "px" });
  }
  if (look !== "b") for (const b of [...outer, ...wraps]) for (const k of b.children) { if (k.tagName !== "DIV" || boxes.includes(k) || k.closest("button")) continue; const cs = getComputedStyle(k), r = k.getBoundingClientRect(), br = b.getBoundingClientRect(); if (r.width > br.width - 4 && parseFloat(cs.paddingLeft) >= 8 && parseFloat(cs.paddingLeft) <= 20 && clear(cs.backgroundColor) && cs.backgroundImage === "none") { mark(k, "inset"); set(k, { "padding-left": "0", "padding-right": "0" }); } }
  // A full-width row that is a button (Settings' four rows, a sheet's list of choices): boxed like a card, but skipped above
  // because it is a control. Listed so the page's look can reach it: it is a row of a list, not a call to action.
  const rw = (root === document ? document.documentElement : root).getBoundingClientRect().width;
  for (const b of root.querySelectorAll("button,[role=button],a")) {
    const r = b.getBoundingClientRect(), cs = getComputedStyle(b); if (r.width < rw * 0.7 || r.height < 44 || cs.textAlign === "center" && cs.display !== "flex") continue;
    if (cs.display === "flex" && cs.justifyContent === "center") continue;
    const edged = ["Top", "Left", "Right", "Bottom"].every(k => parseFloat(cs["border" + k + "Width"]) >= 1 && !clear(cs["border" + k + "Color"])); if (!edged || hue(cs.borderTopColor) || hue(cs.backgroundColor)) continue;
    const sibs = [...b.parentElement.children].filter(x => x.tagName === b.tagName && Math.abs(x.getBoundingClientRect().width - r.width) < 2).length;
    mark(b, sibs > 1 ? "rowbtn-list" : "rowbtn");
  }
  if (opts.noHead) return marks;
  // Section headings: a small capital label that leads a section becomes the display face, as Home's headings are.
  // A label in a row of labels (a table's column heads) or inside a nested box stays small and goes grey.
  for (const n of root.querySelectorAll("div,span,h1,h2,h3,h4")) {
    if (n.closest("button,a,nav,header,[role=banner],svg,label,th,table,[role=dialog] > div:first-child > div:first-child")) continue;
    const txt = [...n.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join("").trim(); if (txt.length < 4) continue;
    const cs = getComputedStyle(n), size = parseFloat(cs.fontSize), caps = cs.textTransform === "uppercase" || (/^[^a-z]*[A-Z][^a-z]*$/.test(txt) && txt.length > 5);
    if (!caps || size > 14 || size < 11 || /Barlow/.test(cs.fontFamily) || /IBM Plex/.test(cs.fontFamily)) continue;
    if (parseFloat(cs.letterSpacing) < 0.2 && cs.textTransform !== "uppercase") continue;
    const box = boxes.find(b => b.contains(n));
    const p = n.parentElement, pcs = getComputedStyle(p), row = pcs.display.includes("flex") && pcs.flexDirection === "row" || pcs.display === "grid";
    const peers = row ? [...p.children].filter(x => x !== n && /^[^a-z]{3,}$/.test((x.innerText || "").trim())).length : 0;
    const nx = n.nextElementSibling, ncs = nx && getComputedStyle(nx), kicker = ncs && parseFloat(ncs.fontSize) >= 15 && parseInt(ncs.fontWeight) >= 600 && (nx.innerText || "").trim().length > 0 && (nx.innerText || "").length < 60;
    const lead = !peers && !kicker && (!box ? n.getBoundingClientRect().left < 60 : (!inner.includes(box) && n.getBoundingClientRect().top - box.getBoundingClientRect().top < 44));
    if (lead) mark(n, "head"); else if (box) mark(n, "label");
    if (lead) set(n, { "font-family": DISPLAY, "font-size": "18px", "font-weight": "600", "letter-spacing": "0.7px", "text-transform": "uppercase", color: T.text, "line-height": "1.2" });
    else if (box) set(n, { color: T.muted, "letter-spacing": "0.8px" });
  }
  return marks;
};
