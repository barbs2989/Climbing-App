// PRESS A POP-UP'S WAY OUT, and say what the pop-up did (owner, 2026-12-26: "X out button didn't work on edit trip
// report. Do any other buttons don't work?"). Shared by check:pinned-dismiss (every overlay in the demo) and
// check:signed-in (the ones only a real account can open: a profile, a crew invite, a vouch, a recap).
//
// The TOPMOST fixed layer's first visible ✕ / ← Back is clicked with a real pointer at its centre. Returns null when
// there is nothing to press (no such control, it is disabled, or it is covered: the pinned walk fails that itself),
// else { ctl, did } where did is "closed" (its layer is gone), "asked" (another layer opened over it, a Discard? sheet),
// "changed" (what it shows changed: a Back inside a stepped flow) or "" (NOTHING happened: a dead control).
// Read at 0.7 s and again 2.5 s later, so a close that waits on a save or an animation is slow, not dead.
export async function pressDismiss(page) {

  const at = await page.evaluate(() => {
    const isOverlayRoot = (el) => { const cs = getComputedStyle(el); if (cs.position !== "fixed" || cs.display === "none" || cs.visibility === "hidden") return false; const r = el.getBoundingClientRect(); return r.width >= innerWidth * 0.5 && r.height >= innerHeight * 0.25; };
    const isDismiss = (b) => { const a = (b.getAttribute("aria-label") || "").trim(), t = (b.textContent || "").trim(); if (/^(remove|delete|dismiss|clear)\b/i.test(a)) return false; return /^(close|back)\b/i.test(a) || t === "✕" || /^← ?Back\b/.test(t); };
    const visible = (b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(b).visibility !== "hidden"; };
    const roots = [...document.querySelectorAll("div")].filter(isOverlayRoot);
    const root = roots[roots.length - 1];
    if (!root) return null;
    const ctl = [...root.querySelectorAll("button")].filter(isDismiss).filter(visible)[0];
    if (!ctl || ctl.disabled) return null;
    ctl.scrollIntoView({ block: "nearest" });
    const r = ctl.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const hit = document.elementFromPoint(x, y);
    if (!(hit && (hit === ctl || ctl.contains(hit)))) return null; // covered: the scan above already fails that
    root.setAttribute("data-cm-walk-root", "");
    window.__walkBefore = { layers: roots.length, text: (root.innerText || "").replace(/\d/g, ""), url: location.href };
    return { x, y, ctl: (ctl.getAttribute("aria-label") || ctl.textContent || "").trim().slice(0, 30) };
  });
  if (!at) return null;
  await page.mouse.click(at.x, at.y);
  const read = () => page.evaluate(() => {
    const isOverlayRoot = (el) => { const cs = getComputedStyle(el); if (cs.position !== "fixed" || cs.display === "none" || cs.visibility === "hidden") return false; const r = el.getBoundingClientRect(); return r.width >= innerWidth * 0.5 && r.height >= innerHeight * 0.25; };
    const root = document.querySelector("[data-cm-walk-root]"), b = window.__walkBefore;
    if (!root || !isOverlayRoot(root)) return "closed";
    if ([...document.querySelectorAll("div")].filter(isOverlayRoot).length > b.layers) return "asked";
    if ((root.innerText || "").replace(/\d/g, "") !== b.text || location.href !== b.url) return "changed";
    return "";
  });
  await page.waitForTimeout(700);
  let did = await read();
  if (!did) { await page.waitForTimeout(2500); did = await read(); }
  await page.evaluate(() => { const r = document.querySelector("[data-cm-walk-root]"); if (r) r.removeAttribute("data-cm-walk-root"); });
  return { ctl: at.ctl, did };
}
