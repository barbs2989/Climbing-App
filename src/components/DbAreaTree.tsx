import { FONT_DISPLAY } from "../../lib/fonts.js";
import type { AreaRow } from "../types/app.ts";
import PopupFrame from "./PopupFrame.tsx";
import { knotHead } from "../../lib/accents.js";
import { tx } from "../../lib/tapWords.js";
import { useAreaChildren, useCountries, useAreaSearch, areaSearchTotal } from "../../lib/db";
import Chevron from "./Chevron.tsx";
import AreaRowArrow from "./AreaRowArrow.tsx";
import LoadingRows from "./LoadingRows.tsx";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { POP_BACK, POP_CLOSE } from "../../lib/popupChrome.js";
import { clickable } from "../../lib/clickable";
import { ATYPE } from "../../lib/areaBrowserShared.js";
import type { C as Palette } from "../../ClimbMatchCore.jsx";

export interface DbAreaTreeArea extends Pick<AreaRow, "id" | "name" | "parent_name"> {
  parent_id: string;
  area_type: keyof typeof ATYPE;
  route_count: number;
}
interface DbAreaTreeNodeProps {
  area: DbAreaTreeArea;
  depth: number;
  currentId: string;
  /** Ids listed first among their siblings: the whole path you are on (country, state, every area drilled through, the current one). */
  pinIds?: string[] | null;
  expanded: Set<string>;
  onToggle: (id: string) => void;
  onNavigate: (a: DbAreaTreeArea) => void;
  C: typeof Palette;
}
interface DbAreaTreeRootsProps {
  currentId: string;
  pinIds?: string[] | null;
  expanded: Set<string>;
  onToggle: (id: string) => void;
  onNavigate: (a: DbAreaTreeArea) => void;
  C: typeof Palette;
}
export interface DbAreaTreeProps {
  /** The state being browsed; its parent (the country) opens expanded too. */
  stateRoot: DbAreaTreeArea;
  current: DbAreaTreeArea;
  /** Ids of every area drilled through, expanded on open. */
  ancestorIds?: string[] | null;
  onNavigate: (a: DbAreaTreeArea) => void;
  onClose: () => void;
  C: typeof Palette;
}

// ── All areas: full-screen expandable tree, DB-catalog equivalent of the static
// AreaTree. Only WA's hierarchy is deep enough to matter here, and even a single
// state can run to thousands of areas, so unlike the static version (which
// preloads and expands the whole subtree from the in-memory MOUNTAINS array)
// this fetches each node's children only once it's actually expanded. ──
// The state you are browsing, and the country above it, are listed FIRST among their
// siblings. The tree opens with the country expanded, and its states are alphabetical,
// so Washington used to sit halfway down a list of fifty — the one row you came from was
// the one you had to scroll to find. Everything else keeps its order.
//
// The same holds at EVERY level of the path, not only the top two (owner note
// 2026-11-26: on a sub-area, "the drop-down in the area that I am on or just clicked from
// is in the middle ... I often have to scroll way down the page to find out where I am at
// in the hierarchy tree"). Only the country and the state were pinned, so below the state
// each area drilled through sat alphabetically among its siblings, its open drop-down in
// the middle of the list, and "You are here" could be hundreds of rows down. Every area
// on the path is now pinned first among its siblings, so the tree opens reading straight
// down — country, state, region, ..., the area you are on, what is inside it — and the
// siblings of each level follow. The sort is stable: every other row keeps its order.
const pinFirst = (list: DbAreaTreeArea[], pinIds?: string[] | null) => pinIds && pinIds.length ? [...list].sort((a, b) => (pinIds.includes(b.id) ? 1 : 0) - (pinIds.includes(a.id) ? 1 : 0)) : list;
function DbAreaTreeNode({ area, depth, currentId, pinIds, expanded, onToggle, onNavigate, C }: DbAreaTreeNodeProps) {
  const isOpen = expanded.has(area.id);
  // `error` is destructured because without it a FAILED children fetch left `children`
  // undefined and fell through to "No sub-areas." — an affirmative claim that a
  // formation holds nothing, on a node that may hold plenty. main.jsx sets
  // networkMode "always", so an offline device errors immediately rather than pausing,
  // which makes this the common case rather than a rare one.
  const { data: children, isLoading, error } = useAreaChildren(area.id, { enabled: isOpen });
  const cur = area.id === currentId;
  const n = area.route_count;
  // Indent TAPERS. It used to be 22px per level with no ceiling, so the spires under
  // Liberty Bell Group (depth 7: usa > wa > region > hwy 20 > north cascades > pass >
  // group) spent 168px on indent and the name was ellipsised to a few letters on a 390px
  // phone. Every level must still step right — a hard cap put the group and its own
  // spires at one indent, reading as siblings — so past depth 4 each level costs 6px.
  const pad = 12 + Math.min(depth, 4) * 12 + Math.max(depth - 4, 0) * 6;
  return (
    <div>
      <div data-tree-current={cur ? "true" : undefined} style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 12px 12px " + pad + "px", borderBottom: "1px solid " + C.borderLight, background: cur ? C.blueBg : "transparent" }}>
        <button onClick={() => onToggle(area.id)} aria-label={(isOpen ? "Collapse " : "Expand ") + area.name} aria-expanded={isOpen} style={{ flexShrink: 0, width: 44, height: 44, minHeight: 44, borderRadius: 8, border: "1.5px solid " + C.blue, background: C.blueBg, color:C.onSolid, fontSize: 18, fontWeight: 800, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Chevron open={isOpen} color={C.blue} /></button>
        {/* One target opens the area: the name, its count and the chevron. The chevron used
            to be a separate 16px span and the name was cut to one line, so the only ways in
            were a sliver of truncated text or an arrow a thumb barely covers. Names wrap. */}
        <button onClick={() => onNavigate(area)} aria-label={"View " + area.name + (n > 0 ? ", " + n + " climb" + (n !== 1 ? "s" : "") : "")} style={{ flex: 1, minWidth: 0, minHeight: 44, display: "flex", alignItems: "center", gap: 8, textAlign: "left", background: "none", border: "none", cursor: "pointer", padding: "2px 0" }}>
          <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 14, lineHeight: 1.3, fontWeight: cur ? 800 : 700, color: cur ? C.blue : C.text, overflowWrap: "anywhere" }}>{area.name}{cur ? <span style={{ marginLeft: 8, fontSize: 10, fontWeight: 800, color: C.blue, background: C.bg, border: "1px solid " + C.blueDim, borderRadius: 20, padding: "1px 8px", whiteSpace: "nowrap", display: "inline-block" }}>You are here</span> : null}</div>
          {n > 0 ? <div style={{ fontSize: 12, fontWeight: 600, color: C.textMuted, marginTop: 2 }}>{n.toLocaleString() + " climb" + (n !== 1 ? "s" : "")}</div> : null}</div>
          <AreaRowArrow C={C} />
        </button>
      </div>
      {isOpen ? (
        isLoading
          ? <LoadingRows C={C} label="Loading…" style={{padding: "10px 14px 10px " + (pad + 46) + "px"}}/>
          : children && children.length
            ? pinFirst(children, pinIds).map((k: DbAreaTreeArea) => <DbAreaTreeNode key={k.id} area={k} depth={depth + 1} currentId={currentId} pinIds={pinIds} expanded={expanded} onToggle={onToggle} onNavigate={onNavigate} C={C} />)
            : error
              ? <div style={{ padding: "10px 14px 10px " + (pad + 46) + "px", color: C.amber, fontSize: 12 }}>Couldn’t load what’s inside.</div>
              : n > 0
                // A leaf that holds climbs: say so and open them (owner note 2026-12-17: "after they get
                // to the last sub area ... should we show the list of climbs there?"). The area page IS
                // the climb list, so the row is a button into it rather than a dead-end sentence.
                ? <button onClick={() => onNavigate(area)} style={{ display: "block", textAlign: "left", width: "100%", minHeight: 44, padding: "10px 14px 10px " + (pad + 46) + "px", background: "transparent", border: "none", borderBottom: "1px solid " + C.borderLight, cursor: "pointer", color: C.blue, fontSize: 13, fontWeight: 700, fontFamily: "inherit" }}>{"No sub-areas. View the " + n.toLocaleString() + " climb" + (n !== 1 ? "s" : "") + " here →"}</button>
                : <div style={{ padding: "10px 14px 10px " + (pad + 46) + "px", color: C.textMuted, fontSize: 12 }}>No sub-areas.</div>
      ) : null}
    </div>
  );
}
// The top of the tree is the top of the CATALOG — the same root the drill-down calls
// "All areas" in its own breadcrumb. This used to render `stateRoot` as depth 0, so a
// screen titled "All areas" began at Washington and silently omitted the two levels
// above it (usa > washington), which is precisely the level the breadcrumb beside it
// labels "All areas". The tree and the drill-down agreed at every level below the state
// and disagreed about where the hierarchy starts.
//
// `useCountries` rather than a fresh useAreaChildren(null): it is the same query the
// country picker on the area screen has already run, so opening the tree costs no
// request. Children below this are still fetched only on expand — the catalog is 47k
// areas and eagerly walking it has never been affordable.
function DbAreaTreeRoots({ currentId, pinIds, expanded, onToggle, onNavigate, C }: DbAreaTreeRootsProps) {
  const { data: roots, isLoading, error } = useCountries();
  const pad = { padding: "16px 16px", color: C.textMuted, fontSize: 13 };
  if (isLoading) return <div style={pad}>Loading…</div>;
  if (error) return <div style={{ ...pad, color: C.amber }}>Couldn’t load the area tree.</div>;
  if (!roots || !roots.length) return <div style={pad}>No areas.</div>;
  return pinFirst(roots, pinIds).map((r: DbAreaTreeArea) => <DbAreaTreeNode key={r.id} area={r} depth={0} currentId={currentId} pinIds={pinIds} expanded={expanded} onToggle={onToggle} onNavigate={onNavigate} C={C} />);
}
export default function DbAreaTree({ stateRoot, current, ancestorIds, onNavigate, onClose, C }: DbAreaTreeProps) {
  // Open on the path you are actually standing on: the country above the state, the
  // state, and every area you have drilled through. Without the country the new root
  // level would render collapsed and the tree would open showing two rows.
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set([stateRoot.parent_id, stateRoot.id, ...(ancestorIds || [])].filter(Boolean)));
  const [q, setQ] = useState("");
  // 60 rather than the 40 the in-page search box uses: this is a full-screen list with
  // nothing else competing for the height, so the same cap that suits an inline dropdown
  // just truncates more often here.
  const { data: results, isLoading: searching, isPlaceholderData: held, error: searchError } = useAreaSearch(stateRoot.id, q.trim(), 60);
  // eslint-disable-next-line @typescript-eslint/no-unused-expressions -- original ternary statement, kept verbatim
  const toggle = (id: string) => setExpanded(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const total = areaSearchTotal(results);
  const pathIds = [stateRoot.parent_id, stateRoot.id, ...(ancestorIds || []), current ? current.id : null].filter((x): x is string => !!x);
  // Pinning puts the path at the top, but each level loads on its own, so bring the
  // "You are here" row into view once it has rendered — once only, so a climber who then
  // scrolls or opens other branches is never yanked back. "nearest" leaves the list alone
  // when the row is already on screen (the usual case, keeping the path above it in view)
  // and scrolls only when the row would land below the fold, as on a deep path.
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const revealed = useRef(false);
  useEffect(() => {
    const box = scrollRef.current;
    if (q.trim() || revealed.current || !box) return;
    const reveal = () => {
      const row = box.querySelector<HTMLElement>("[data-tree-current]");
      if (!row) return false;
      revealed.current = true;
      if (typeof row.scrollIntoView === "function") row.scrollIntoView({ block: "nearest" });
      return true;
    };
    if (reveal()) return;
    const mo = new MutationObserver(() => { if (reveal()) mo.disconnect(); });
    mo.observe(box, { childList: true, subtree: true });
    const stop = window.setTimeout(() => mo.disconnect(), 15000);
    return () => { mo.disconnect(); window.clearTimeout(stop); };
  }, [q]);

  // Portal to <body> — this component mounts deep inside the tab content tree,
  // and an ancestor there creates its own stacking context, which traps a plain
  // position:fixed child under the app's own sticky top nav despite a higher
  // z-index. Escaping to <body> sidesteps that entirely.
  return createPortal(
    <PopupFrame C={C} kind="column" z={400}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "16px 16px", borderBottom: "1px solid " + C.border, flexShrink: 0 }}>
        <button title="Back" onClick={onClose} aria-label="Back" style={POP_BACK}>{"←"}</button>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{fontFamily:FONT_DISPLAY,letterSpacing:0.7,textTransform:"uppercase", color: C.text, fontSize:20, fontWeight:600, ...knotHead(C.brand) }}>All areas</div>
          {/* The subtitle used to read "<state> — tap a name to jump, ▸ to expand", which
              answers "what can I do here" and never "where am I". This screen is opened
              from an area page and covers it completely, so without naming the area you
              came from there is nothing on screen tying the tree back to it — the "You
              are here" badge is the only marker and it can be many scrolls down a
              collapsed tree. The instructions moved under the filter box, where they sit
              beside the control they describe. */}
          <div style={{ fontSize: 12, color: C.textMuted, marginTop: 2, overflowWrap: "anywhere" }}>
            {current && current.id !== stateRoot.id ? "Viewing " + current.name + " · " + stateRoot.name : stateRoot.name}
          </div>
        </div>
        <button onClick={onClose} aria-label="Close" style={POP_CLOSE}>{"✕"}</button>
      </div>
      <div style={{ padding: "12px 16px", borderBottom: "1px solid " + C.border, flexShrink: 0 }}>
        <input aria-label="Search areas, crags and peaks" value={q} onChange={e => setQ(e.target.value)} placeholder={"Search " + stateRoot.name + "’s areas, crags and peaks…"} style={{ width: "100%", padding: "12px 12px", borderRadius: 8, border: "1px solid " + C.field, background: C.surface, color: C.text, fontSize: 14, outline: "none", boxSizing: "border-box" }} />
        {q.trim() && (
          <div style={{ fontSize: 12, color: C.textMuted, marginTop: 8, lineHeight: 1.45 }}>
            {total > 0 ? tx("Best matches first — tap one to open it.") : "Searches every area under " + stateRoot.name + ", at any depth."}
          </div>
        )}
      </div>
      <div ref={scrollRef} style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", paddingBottom: 30 }}>
        {q.trim() ? (
          searching || (held && !(results && results.length)) ? <LoadingRows C={C} label="Loading…" style={{padding: "24px 16px"}}/>
          : searchError ? <div style={{ padding: "24px 16px", textAlign: "center", color: C.red, fontSize: 13 }}>Couldn't search areas — check your connection and try again.</div>
          : !results || !results.length ? <div style={{ padding: "24px 16px", textAlign: "center", color: C.textMuted, fontSize: 13 }}>{'No areas match "' + q.trim() + '"'}</div>
          : <>
            {results.map((m: DbAreaTreeArea) => (
              <div key={m.id} {...clickable(() => onNavigate(m))} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderBottom: "1px solid " + C.borderLight, cursor: "pointer", background: m.id === current.id ? C.blueBg : "transparent" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: m.id === current.id ? C.blue : C.text, lineHeight: 1.3, overflowWrap: "anywhere" }}>{m.name}{m.id === current.id ? <span style={{ marginLeft: 8, fontSize: 10, fontWeight: 800, color: C.blue, background: C.bg, border: "1px solid " + C.blueDim, borderRadius: 20, padding: "1px 8px" }}>You are here</span> : null}</div>
                  {/* The RPC has always returned area_type and this row threw it away, so a
                      hit read as a bare name with no way to tell a summit from a boulder —
                      while the in-page Areas search two screens over renders exactly this
                      line. Same data, same shape, so the two searches now agree. */}
                  <div style={{ fontSize: 12, color: C.textMuted, overflowWrap: "anywhere" }}>{[ATYPE[m.area_type] || m.area_type, m.parent_name, m.route_count > 0 ? m.route_count.toLocaleString() + " climb" + (m.route_count !== 1 ? "s" : "") : null].filter(Boolean).join(" · ")}</div>
                </div>
                <AreaRowArrow C={C} />
              </div>
            ))}
            {/* Never truncate silently. Before 0147 this list was the alphabetically-first
                40 of however many matched, with nothing on screen admitting it — so a
                search for "mount" in Washington showed A–G of 216 and Mount Rainier read
                as missing from the catalog. */}
            {total > results.length ? (
              <div style={{ padding: "16px 16px", textAlign: "center", color: C.textMuted, fontSize: 12, lineHeight: 1.5 }}>
                {"Showing the " + results.length + " closest matches of " + total.toLocaleString() + " — keep typing to narrow it down."}
              </div>
            ) : null}
          </>
        ) : (
          <DbAreaTreeRoots currentId={current.id} pinIds={pathIds} expanded={expanded} onToggle={toggle} onNavigate={onNavigate} C={C} />
        )}
      </div>
    </PopupFrame>,
    document.body
  );
}
