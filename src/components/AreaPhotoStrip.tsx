import { useState, useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useAreaPhotoFeed, uploadAreaPhoto } from "../../lib/db";
import { photoThumb } from "../../lib/photoThumb";
import { POP_CLOSE_MEDIA } from "../../lib/popupChrome.js";
import PhotoSwiper from "./PhotoSwiper.tsx";
import type { C as Palette } from "../../ClimbMatchCore.jsx";

/** An area_photos row (0411, 0541) with its public URL: a topo (storage_path) or a Photos-tab route photo (url). */
export interface AreaFeedPhoto { id: string; url: string | null; storage_path?: string | null; alt?: string | null; /** The uploader's caption (topos.caption 0362, a route photo's value->caption 0554). */ caption?: string | null; route_id?: string | null; route_name?: string | null; area_id: string; area_name?: string | null; created_at: string }
export interface AreaPhotoStripProps {
  area: { id: string; name: string };
  C: typeof Palette;
  /** Signed in: the Add tile uploads. Signed out: it asks to sign in. */
  signedIn: boolean;
  onSignIn?: () => void;
  /** Opens the climb a route photo was posted on. */
  onOpenRoute?: (r: { id: string; name?: string }) => void;
  /** Draws the strip inside the page's card. Not called at all on a general area, so no empty card is left. */
  wrap?: (el: ReactNode) => ReactNode;
}

const CARD_W = 150, CARD_H = 200;

// PHOTOS on an area page. First a thin line (owner, 2026-11-11: "a thin line for photos that can be uploaded and feed
// photos that people uploaded for photos within that hierarchy tree"), a 64px strip; since 2026-12-16 photo CARDS big
// enough to see (owner, after the gallery mockup: "photos posted on routes or area pages need to show well enough and
// have a scrolling feature"): 150x200, scrolled sideways, each naming the climb it was posted on; See all lays them out
// two across. The area's own photos and every route photo under it, newest first. Tapping one opens the viewer, which
// SWIPES through all of them, naming where each was taken, with a way to the climb it came from.
// WHICH PAGES (owner note 2026-11-25: "We shouldn't have photos for general areas like north cascades"): the
// database decides (`area_takes_photos`, 0541) and answers `place`. A general area -- a state, a range, or a
// region spread over many km like North Cascades or Leavenworth -- draws nothing, not even the Add tile.
// While the answer is loading nothing is drawn either, so a general area never flashes a strip. A FAILED
// read still draws the strip with "Couldn't load photos": the page cannot tell, and silence would read as none.
export default function AreaPhotoStrip({ area, C, signedIn, onSignIn, onOpenRoute, wrap }: AreaPhotoStripProps) {
  const feed = useAreaPhotoFeed(area.id);
  const [view, setView] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fd = feed.data as { place: boolean; photos: AreaFeedPhoto[] } | undefined;
  const photos: AreaFeedPhoto[] = (fd ? fd.photos : []).filter(p => !!p.url);
  const n = photos.length;
  // The viewer closes on Escape or its ✕ (the backdrop is not a control); the arrow keys step through it.
  useEffect(() => {
    if (view === null) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setView(null);
      else if (e.key === "ArrowRight") setView(v => v === null ? v : Math.min(n - 1, v + 1));
      else if (e.key === "ArrowLeft") setView(v => v === null ? v : Math.max(0, v - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, n]);
  const add = (f: File) => {
    setBusy(true); setErr(null);
    uploadAreaPhoto(area.id, f, null).then(() => feed.refetch(), (e: unknown) => setErr(e instanceof Error && e.message ? e.message : "Couldn't add the photo — try again.")).finally(() => setBusy(false));
  };
  if (fd ? !fd.place : !feed.error) return null;
  const where = (p: AreaFeedPhoto) => p.route_name || p.area_name || area.name;
  const addTile = { flex: "0 0 112px", width: 112, height: all ? 120 : CARD_H, borderRadius: 12, boxSizing: "border-box" as const, border: "1.5px dashed " + C.field, background: C.bg, color: busy ? C.blue : C.textSub, fontSize: 13, fontWeight: 700, display: "flex", flexDirection: "column" as const, alignItems: "center", justifyContent: "center", gap: 6 };
  const plus = <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;
  const adder = signedIn
    ? <label aria-label={"Add a photo of " + area.name} style={{ ...addTile, cursor: busy ? "default" : "pointer" }}>
        {busy ? null : plus}{busy ? "Adding…" : "Add photo"}
        <input type="file" accept="image/*" disabled={busy} onChange={e => { const f = e.target.files && e.target.files[0]; if (f) add(f); e.target.value = ""; }} className="cm-file-input" />
      </label>
    : <button onClick={onSignIn} aria-label="Sign in to add a photo" style={{ ...addTile, cursor: "pointer" }}>{plus}{"Add photo"}</button>;
  const card = (p: AreaFeedPhoto, i: number, grid: boolean) => <button key={p.id} onClick={() => setView(i)} aria-label={"Open photo " + (i + 1) + " of " + n + (p.route_name ? ", taken on " + p.route_name : p.area_name ? ", of " + p.area_name : "") + (p.alt ? ": " + p.alt : "")} style={{ flex: grid ? undefined : "0 0 " + CARD_W + "px", width: grid ? "100%" : CARD_W, padding: 0, border: "none", background: "none", color: C.text, textAlign: "left", cursor: "zoom-in", minWidth: 0 }}>
    <img loading="lazy" decoding="async" src={photoThumb(p.url as string, grid ? 240 : CARD_W)} alt="" style={{ display: "block", width: "100%", height: grid ? undefined : CARD_H, aspectRatio: grid ? "3 / 4" : undefined, objectFit: "cover", borderRadius: 12, border: "1px solid " + C.border, background: C.card, boxSizing: "border-box" }} />
    <span style={{ display: "block", fontSize: 13, fontWeight: 600, marginTop: 6, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{where(p)}</span>
  </button>;
  const cur = view === null ? null : photos[Math.min(view, n - 1)] || null;
  const round = (off: boolean) => ({ width: 48, height: 48, flex: "none" as const, borderRadius: 24, border: "none", background: "rgba(255,255,255,0.14)", color: "#fff", cursor: off ? "default" : "pointer", opacity: off ? 0.3 : 1, display: "flex", alignItems: "center", justifyContent: "center" });
  const body = <div style={{ padding: "12px 0 14px", borderTop: "1px solid " + C.border }}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8, padding: "0 16px" }}>
      <h2 style={{ margin: 0, fontSize: 12, fontWeight: 800, color: C.text, letterSpacing: 0.4, textTransform: "uppercase" }}>{"Photos" + (n ? " · " + n + (n >= 40 ? "+" : "") : "")}</h2>
      {feed.error && !fd ? <span style={{ fontSize: 11.5, color: C.textMuted }}>{"Couldn't load photos"}</span> : null}
      {n > 2 ? <button onClick={() => setAll(a => !a)} aria-expanded={all} style={{ minHeight: 44, display: "inline-flex", alignItems: "center", padding: "0 4px", background: "none", border: "none", color: C.blue, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>{all ? "Show less" : "See all"}</button> : null}
    </div>
    {err ? <div role="alert" style={{ fontSize: 12, color: C.red, marginBottom: 6, lineHeight: 1.4, padding: "0 16px" }}>{err}</div> : null}
    {all
      ? <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10, padding: "0 16px" }}>{photos.map((p, i) => card(p, i, true))}{adder}</div>
      : <div className="cm-hscroll" style={{ display: "flex", gap: 10, overflowX: "auto", overscrollBehaviorX: "contain", scrollbarWidth: "none", scrollSnapType: "x proximity", scrollPaddingLeft: 16, padding: "0 16px 2px" }}>
          {photos.map((p, i) => card(p, i, false))}
          {adder}
          {fd && !n ? <div style={{ alignSelf: "center", fontSize: 12, color: C.textMuted, paddingLeft: 4 }}>{"No photos here yet."}</div> : null}
        </div>}
    {cur && view !== null ? createPortal(<div role="dialog" aria-label="Photo viewer" aria-modal="true" data-sheet="viewer" style={{ position: "fixed", inset: 0, background: "#000", zIndex: 99999, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", position: "relative", minHeight: 64, flexShrink: 0 }}>
        <div style={{ color: "#fff", fontSize: 14, fontWeight: 700 }}>{n > 1 ? (view + 1) + " of " + n : "Photo"}</div>
        <button onClick={() => setView(null)} style={Object.assign({}, POP_CLOSE_MEDIA, { position: "absolute", top: 14, right: 16 })} aria-label="Close">✕</button>
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <PhotoSwiper items={photos} index={view} onIndex={setView} label={"Photos of " + area.name} height="100%" render={(p, i) => <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", padding: "0 8px", boxSizing: "border-box" }}><img loading={Math.abs(i - view) <= 1 ? "eager" : "lazy"} decoding="async" src={p.url as string} alt={p.alt || "Photo of " + where(p)} style={{ maxWidth: "100%", maxHeight: "100%", borderRadius: 8, objectFit: "contain" }} /></div>} />
      </div>
      <div style={{ flexShrink: 0, padding: "12px 16px 18px", maxWidth: 520, width: "100%", margin: "0 auto", boxSizing: "border-box" }}>
        {cur.caption ? <div style={{ maxHeight: "18vh", overflowY: "auto", overscrollBehavior: "contain", color: "#fff", fontSize: 14, lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere", marginBottom: 4 }}>{cur.caption}</div> : null}
        <div style={{ color: C.textSub, fontSize: 12.5, marginBottom: 12 }}>{cur.route_name ? "Taken on " + cur.route_name + (cur.area_name ? " · " + cur.area_name : "") : cur.area_name || area.name}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button aria-label="Previous photo" disabled={view <= 0} onClick={() => setView(Math.max(0, view - 1))} style={round(view <= 0)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
          {cur.route_id && onOpenRoute ? <button onClick={() => { const r = { id: cur.route_id as string, name: cur.route_name || undefined }; setView(null); onOpenRoute(r); }} style={{ flex: 1, minHeight: 46, padding: "0 16px", borderRadius: 12, border: "1px solid " + C.actionEdge, background: C.actionSolid, color: C.onSolid, fontSize: 14, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{"Open " + (cur.route_name || "climb")}</button> : <div style={{ flex: 1 }} />}
          <button aria-label="Next photo" disabled={view >= n - 1} onClick={() => setView(Math.min(n - 1, view + 1))} style={round(view >= n - 1)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
        </div>
      </div>
    </div>, document.body) : null}
  </div>;
  return <>{wrap ? wrap(body) : body}</>;
}
