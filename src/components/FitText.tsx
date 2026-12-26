import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

export interface FitTextProps {
  /** The words, as a string: a new one is measured again. */
  text: string;
  /** Font sizes to try, largest first. The first one the words fit on ONE line at is used. */
  sizes: number[];
  /** The tag drawn: the route header's name is the page's h1. */
  as?: "h1" | "div" | "span";
  /** Everything but the font size and the wrapping, which this component owns. */
  style?: CSSProperties;
  title?: string;
  /** What is drawn, when it is more than the bare words (a button around an area's name). */
  children?: ReactNode;
}

// A guard that draws the page with no browser has no layout to measure, and React warns about a layout effect there.
const useMeasure = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * One line of text that SHRINKS to fit its box (owner note, 2026-12-25: "If the name of the climb or area name is too
 * long then shrink the text"). It steps down `sizes` until the words fit on one line; at the smallest size a name that
 * still does not fit wraps, so it is never cut off. Measured in the page (a web font's width is not known before it
 * loads), again when the box changes width and when the fonts arrive. Before the first measure it draws at a size
 * guessed from the length, so a server render and the first paint are close.
 */
export default function FitText({ text, sizes, as = "div", style, title, children }: FitTextProps) {
  const ref = useRef<HTMLElement | null>(null);
  const guess = Math.min(sizes.length - 1, text.length > 52 ? 2 : text.length > 34 ? 1 : 0);
  const [fit, setFit] = useState<{ i: number; wrap: boolean }>({ i: guess, wrap: true });
  useMeasure(() => {
    const el = ref.current;
    if (!el) return;
    let lastW = -1;
    const measure = () => {
      const w = el.clientWidth;
      if (!w) return;
      lastW = w;
      const was = { fs: el.style.fontSize, ws: el.style.whiteSpace };
      el.style.whiteSpace = "nowrap";
      let i = 0, wrap = false;
      for (; i < sizes.length; i++) { el.style.fontSize = sizes[i] + "px"; if (el.scrollWidth <= w + 1) break; }
      if (i >= sizes.length) { i = sizes.length - 1; wrap = true; }
      el.style.fontSize = was.fs; el.style.whiteSpace = was.ws;
      setFit((f) => (f.i === i && f.wrap === wrap ? f : { i, wrap }));
    };
    measure();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(() => { if (el.clientWidth !== lastW) measure(); }); ro.observe(el); }
    let live = true;
    const fonts = typeof document !== "undefined" ? document.fonts : null;
    if (fonts && fonts.ready) fonts.ready.then(() => { if (live) measure(); }, () => { /* no font set to wait for */ });
    return () => { live = false; if (ro) ro.disconnect(); };
  }, [text, sizes.join(",")]); // the joined values, not the array: `sizes` may be a new array each render
  const Tag = as;
  return <Tag ref={(n: HTMLElement | null) => { ref.current = n; }} title={title} data-cm-fit={fit.wrap ? "wrap" : "line"} style={{ ...style, display: "block", minWidth: 0, fontSize: sizes[fit.i], whiteSpace: fit.wrap ? "normal" : "nowrap", overflowWrap: "anywhere" }}>{children == null ? text : children}</Tag>;
}
