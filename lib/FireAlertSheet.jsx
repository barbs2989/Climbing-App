// The full text of one fire-weather product (Red Flag Warning, Fire Weather Watch), read in
// the app. Opened from the Fire map's banner and from a route's Fire & smoke panel, so it
// lives in its own file: the route page must not pull Leaflet in with FireMap to show it.
import PopupFrame from "../src/components/PopupFrame.tsx";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { POP_CLOSE } from "./popupChrome.js";
import { useFireAlert, nwsPointPage, fmtEnds, fmtStarts, zoneInEffect } from "./fire";
import LoadingRows from "../src/components/LoadingRows.tsx";
import { safeHref } from "./safeUrl.js";
import { knotHead } from "./accents.js";

// One fire-weather product, in its own words, over the fire map or a route's fire panel. Read from the
// product's api.weather.gov record rather than linking to it (that record is JSON, and
// gone once the product expires). Every state says what it is: loading, the text, a
// product NWS no longer publishes, and a failed read — and every one of them offers
// weather.gov's own page for the place, which lists whatever is in effect there now.
export default function FireAlertSheet({ zone, onClose, C, locale, zIndex = 3100 }) {
  const q = useFireAlert(zone.url);
  // ✕ or Escape closes the sheet (not the map under it).
  useEffect(() => { const k = e => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }; window.addEventListener("keydown", k, true); return () => window.removeEventListener("keydown", k, true); }, [onClose]);
  const live = zoneInEffect(zone);
  const when = live ? fmtEnds(zone.ends, locale) : fmtStarts(zone.starts, locale);
  const d = q.data;
  const para = { fontSize: 13, color: C.text, lineHeight: 1.6, whiteSpace: "pre-wrap", overflowWrap: "anywhere" };
  // Portalled to document.body: opened from the route page it would otherwise sit inside
  // #appscroll, where a fixed overlay is clipped and scrolls with the page (check:overlays).
  return createPortal(
    <PopupFrame C={C} kind="sheet" z={zIndex} role="dialog" aria-label={zone.label}>
      <div style={{ width: "100%", maxWidth: 520, maxHeight: "85%", background: C.surface, borderTop: "1px solid " + C.border, borderRadius: "16px 16px 0 0", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderBottom: "1px solid " + C.border, flexShrink: 0 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: zone.kind === "warning" ? C.red : C.amber, ...knotHead(C.brand) }}>{zone.label}</div>
            {when ? <div style={{ fontSize: 12, color: C.textSub, marginTop: 2 }}>{(live ? "In effect " : "Issued for later, ") + when}</div> : null}
          </div>
          <button onClick={onClose} aria-label="Close" style={POP_CLOSE}>✕</button>
        </div>
        <div style={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "12px 16px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
          {!zone.url ? <div style={{ fontSize: 13, color: C.textSub }}>No text was published with this product.</div>
            : q.error ? <div style={{ fontSize: 13, color: C.textSub }}>Couldn&apos;t load the text — the weather service didn&apos;t answer.</div>
            : !d ? <LoadingRows C={C} label="Loading…"/>
            : d.gone ? <div style={{ fontSize: 13, color: C.textSub }}>This product has expired or been replaced, so its text is no longer published.</div>
            : (
              <>
                {d.headline ? <div style={{ fontSize: 13, fontWeight: 700, color: C.text, lineHeight: 1.45 }}>{d.headline}</div> : null}
                {d.areaDesc ? <div style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.5 }}>{d.areaDesc}</div> : null}
                {d.description ? <div style={para}>{d.description}</div> : null}
                {d.instruction ? <div><div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.5, textTransform: "uppercase", color: C.label, marginBottom: 4 }}>What to do</div><div style={para}>{d.instruction}</div></div> : null}
              </>
            )}
          <a href={safeHref(nwsPointPage(zone.pt))} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, fontWeight: 700, color: C.blue, textDecoration: "none", marginTop: 4 }}>Forecast and alerts for this area on weather.gov →</a>
        </div>
      </div>
    </PopupFrame>,
    document.body
  );
}
