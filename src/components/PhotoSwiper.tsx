import { useEffect, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

export interface PhotoSwiperProps<T> {
  /** The photos, in order. */
  items: ReadonlyArray<T>;
  /** The photo showing. Changing it from outside (a thumbnail, an arrow) scrolls to it. */
  index: number;
  /** Told the photo a SWIPE settled on. */
  onIndex: (i: number) => void;
  /** Draws one slide. The slide box is the full width of the swiper and its full height. */
  render: (item: T, i: number) => ReactNode;
  /** Names the swiper for a screen reader, e.g. "Photos of Saber". */
  label: string;
  /** The swiper's height (a slide fills it). */
  height: number | string;
  /** Draws "3 / 8" over the top right corner. */
  counter?: boolean;
  style?: CSSProperties;
}

const calm = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Photos side by side, ONE showing, swiped through (owner, 2026-12-16, after the gallery mockup: "photos posted on
 * routes or area pages need to show well enough and have a scrolling feature"). It is plain CSS scroll snapping, so a
 * finger, a trackpad and the arrow keys all move it and nothing is animated by script but the jump to a picked index
 * (none under Reduce Motion). Used by the route Photos tab, the route photo viewer and the area photo viewer.
 */
export default function PhotoSwiper<T>({ items, index, onIndex, render, label, height, counter, style }: PhotoSwiperProps<T>) {
  const ref = useRef<HTMLDivElement>(null);
  // The index the strip is AT, and the one a picked jump is still travelling to. While a smooth jump is in flight
  // every slide it passes would otherwise be reported as a swipe, and each report would restart the jump.
  const at = useRef(index);
  const target = useRef<number | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useLayoutEffect(() => { const el = ref.current; if (el) el.scrollLeft = index * el.clientWidth; }, []); // eslint-disable-line react-hooks/exhaustive-deps -- the FIRST position only; later ones go through the effect below, which animates
  useEffect(() => {
    const el = ref.current;
    if (!el || index === at.current) return;
    at.current = index; target.current = index;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { target.current = null; }, 700);
    el.scrollTo({ left: index * el.clientWidth, behavior: calm() ? "auto" : "smooth" });
  }, [index]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const onScroll = () => {
    const el = ref.current;
    if (!el || !el.clientWidth) return;
    const i = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollLeft / el.clientWidth)));
    if (target.current !== null) { if (i === target.current) target.current = null; return; }
    if (i !== at.current) { at.current = i; onIndex(i); }
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight" && index < items.length - 1) { e.preventDefault(); onIndex(index + 1); }
    else if (e.key === "ArrowLeft" && index > 0) { e.preventDefault(); onIndex(index - 1); }
  };
  return <div style={Object.assign({ position: "relative", height }, style)}>
    <div ref={ref} onScroll={onScroll} onKeyDown={onKey} tabIndex={0} role="region" aria-roledescription="carousel" aria-label={label + ", photo " + (index + 1) + " of " + items.length + ". Swipe or use the arrow keys."} className="cm-hscroll" style={{ display: "flex", height: "100%", overflowX: "auto", overflowY: "hidden", scrollSnapType: "x mandatory", overscrollBehaviorX: "contain", scrollbarWidth: "none" }}>
      {items.map((it, i) => <div key={i} style={{ flex: "0 0 100%", width: "100%", height: "100%", scrollSnapAlign: "center", scrollSnapStop: "always", position: "relative", overflow: "hidden" }}>{render(it, i)}</div>)}
    </div>
    {counter && items.length > 1 ? <div aria-hidden="true" style={{ position: "absolute", top: 10, right: 10, background: "rgba(0,0,0,0.66)", color: "#fff", fontSize: 12.5, fontWeight: 700, padding: "5px 10px", borderRadius: 12, pointerEvents: "none" }}>{(index + 1) + " / " + items.length}</div> : null}
  </div>;
}
