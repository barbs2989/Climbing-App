import { Component } from "react";
import { SOLID_FILL } from "./buttonStyles.js";
import { C } from "../ClimbMatchCore.jsx";
import { swallowedChunk, lazyFileMissing, reloadForUpdate } from "./chunkReload.js";
import { reportError } from "./errorReport.js";

// A section-level error boundary. AppErrorBoundary (main.jsx) is the last resort: any throw
// reaching it replaces the WHOLE app with a full-screen card. This one wraps a single section
// of the app (the active tab's content, the route page, the wide-layout page view) so a crash
// costs that section only. The header and the bottom navigation sit outside it, so the climber
// can always move to another tab, and switching tabs or routes remounts it (see the `key`s at
// the call sites in ClimbMatch.jsx), which clears the error without anyone pressing anything.
//
// Try Again clears the error and remounts the children. If the same render throws again, the
// fallback shows again: that is honest, and it costs nothing to try once more.
//
// A lazily-loaded section whose file could not be fetched gets its own card, whose button RELOADS: React.lazy
// keeps a failed import, so Try Again there re-rendered the same failure for ever (lib/chunkReload.js).
// `compact` is for one CARD inside a screen (Home's dashboard cards, 2026-11-26): the card is drawn in the
// card's own place, without the outer padding a whole-tab fallback has, and says the rest of THIS SCREEN
// still works -- true, since each Home card has its own boundary and the tab around them keeps rendering.

export default class SectionErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { err: null }; this.retry = this.retry.bind(this); }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err, info) {
    // Filed to app_errors like a whole-app crash (AppErrorBoundary): until 2026-11-25 this boundary only
    // logged to the console, so a crash it caught — the common case, since it wraps every tab and the
    // route page — reached nobody but the climber. Best effort; the copy below still claims nothing.
    const where = "[section: " + (this.props.name || "section") + "]";
    console.error("[ClimbMatch] section error " + where + ":", err, info && info.componentStack);
    reportError("render", err, where + ((info && info.componentStack) || ""));
  }
  retry() { this.setState({ err: null }); }
  render() {
    if (!this.state.err) return this.props.children;
    const msg = String((this.state.err && this.state.err.message) || this.state.err);
    // A deploy's missing file, mid-reload (lib/chunkReload.js): Try Again cannot help -- React.lazy keeps
    // the failed import -- so it says what happened and offers the reload main.jsx is already doing.
    const updated = swallowedChunk(msg);
    const compact = !!this.props.compact;
    const outer = compact ? { display: "flex", justifyContent: "center", boxSizing: "border-box" } : { padding: "28px 16px", display: "flex", justifyContent: "center", boxSizing: "border-box" };
    if (updated) return (
      <div role="alert" style={outer}>
        <div style={{ maxWidth: 420, width: "100%", boxSizing: "border-box", background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: "22px 18px", textAlign: "center" }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: C.text, marginBottom: 8, lineHeight: 1.3 }}>ClimbMatch was just updated</div>
          <div style={{ fontSize: 13.5, color: C.textSub, lineHeight: 1.55 }}>This part of the app needs the new version. Reloading now; tap Reload if it doesn’t.</div>
          <button type="button" onClick={() => window.location.reload()} style={{ marginTop: 16, width: "100%", boxSizing: "border-box", padding: "12px 16px", borderRadius: 12, border: "1px solid " + C.actionSolid, ...SOLID_FILL(C), color: "#fff", fontSize: 14.5, fontWeight: 700, cursor: "pointer" }}>Reload</button>
        </div>
      </div>
    );
    // The file never arrived and no reload is under way (a second failure, a reload that did not take, no signal).
    // Try Again would re-render the same failed import for ever, so the one button here loads the page again.
    if (lazyFileMissing(msg)) return (
      <div role="alert" style={outer}>
        <div style={{ maxWidth: 420, width: "100%", boxSizing: "border-box", background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: "22px 18px", textAlign: "center" }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: C.text, marginBottom: 8, lineHeight: 1.3 }}>This part of the app couldn’t be downloaded</div>
          <div style={{ fontSize: 13.5, color: C.textSub, lineHeight: 1.55 }}>Either the connection dropped or ClimbMatch was just updated. Reload to get it. Anything you were typing here may be lost.</div>
          <button type="button" onClick={reloadForUpdate} style={{ marginTop: 16, width: "100%", boxSizing: "border-box", padding: "12px 16px", borderRadius: 12, border: "1px solid " + C.actionSolid, ...SOLID_FILL(C), color: "#fff", fontSize: 14.5, fontWeight: 700, cursor: "pointer" }}>Reload</button>
        </div>
      </div>
    );
    return (
      <div role="alert" style={outer}>
        <div style={{ maxWidth: 420, width: "100%", boxSizing: "border-box", background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: "22px 18px", textAlign: "center" }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: C.text, marginBottom: 8, lineHeight: 1.3 }}>Something went wrong loading this section</div>
          <div style={{ fontSize: 13.5, color: C.textSub, lineHeight: 1.55 }}>
            {compact ? "Try again. The rest of this screen still works." : "Try again. Anything you were typing here may be lost. The rest of the app still works, so you can pick another tab."}
          </div>
          <button type="button" onClick={this.retry} style={{ marginTop: 16, width: "100%", boxSizing: "border-box", padding: "12px 16px", borderRadius: 12, border: "1px solid " + C.actionSolid, ...SOLID_FILL(C), color: "#fff", fontSize: 14.5, fontWeight: 700, cursor: "pointer" }}>Try Again</button>
        </div>
      </div>
    );
  }
}
