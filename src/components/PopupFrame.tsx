import type { CSSProperties, HTMLAttributes } from "react";
import type { C as Palette } from "../../ClimbMatchCore.jsx";

export interface PopupFrameProps extends Omit<HTMLAttributes<HTMLDivElement>, "style"> {
  /** The dark-theme palette the caller renders with (core's `C`). */
  C: typeof Palette;
  /**
   * page: an opaque screen of its own that scrolls. column: the same, laid out as a header over a scrolling body.
   * sheet: a dimmed screen with a panel rising from the bottom. card: a dimmed screen that scrolls a panel from the top.
   */
  kind: "page" | "column" | "sheet" | "card";
  /** Its layer. It has to beat whatever it opens over and stay under Z_TOAST (check:zindex). */
  z: number;
  /** card only: the space round the panel. */
  padding?: CSSProperties["padding"];
}

/* THE DESKTOP LAYOUT FINDS POP-UPS BY THESE STYLES (lib/wideLayout.js matches `position: fixed`, `inset: 0px`,
   `max-width: 520px` and `align-items: flex-end` in the page), and scripts/lib/popup-frame.mjs shows the guards the same
   four objects. A change here is a change to every pop-up: check it at phone width and at 1440px. */
const page = (C: typeof Palette, z: number): CSSProperties => ({ position: "fixed", inset: 0, background: C.bg, zIndex: z, overflowY: "auto", overscrollBehavior: "contain", maxWidth: 520, margin: "0 auto", boxSizing: "border-box" });
const column = (C: typeof Palette, z: number): CSSProperties => ({ position: "fixed", inset: 0, background: C.bg, zIndex: z, display: "flex", flexDirection: "column", overscrollBehavior: "contain", maxWidth: 520, margin: "0 auto", boxSizing: "border-box" });
const sheet = (C: typeof Palette, z: number): CSSProperties => ({ position: "fixed", inset: 0, background: C.scrim, zIndex: z, display: "flex", alignItems: "flex-end", justifyContent: "center" });
const card = (C: typeof Palette, z: number, padding: CSSProperties["padding"]): CSSProperties => ({ position: "fixed", inset: 0, background: C.scrimStrong, zIndex: z, display: "flex", alignItems: "flex-start", justifyContent: "center", padding, overflowY: "auto", overscrollBehavior: "contain" });

/** The full-screen layer a pop-up is drawn on (cleanup item 14). The panel, its ✕ and its words are the caller's; so is the portal. */
export default function PopupFrame({ C, kind, z, padding, ...rest }: PopupFrameProps) {
  return <div {...rest} style={kind === "page" ? page(C, z) : kind === "column" ? column(C, z) : kind === "sheet" ? sheet(C, z) : card(C, z, padding)} />;
}
