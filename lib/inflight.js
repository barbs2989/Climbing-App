// lib/inflight.js — one write, however many taps. A button tapped twice (or a Enter-key plus a tap) used to
// start the same insert twice and file a duplicate comment, crew, vouch or report. `once` wraps a write so a call
// whose name AND arguments match one still in flight gets that same promise back instead of starting another.
// It never delays or drops a distinct call, and the entry clears the moment the write settles, so a deliberate
// repeat afterwards (send the same message again) still goes through. Args that cannot be fingerprinted
// (a function, a cycle) skip the coalescing and run normally.
const pending = new Map();
function fingerprint(args) {
  try {
    return JSON.stringify(args, (_k, v) => {
      if (typeof v === "function") throw new Error("fn");
      if (typeof Blob !== "undefined" && v instanceof Blob) return "blob:" + v.size + ":" + v.type + ":" + (v.name || "") + ":" + (v.lastModified || 0);
      return v;
    });
  } catch { return null; }
}
/**
 * @template {(...a: any[]) => any} F
 * @param {string} name
 * @param {F} fn
 * @returns {F}
 */
export function once(name, fn) {
  return /** @type {F} */ (/** @type {unknown} */ (function onceWrapped(/** @type {any[]} */ ...args) {
    const fp = fingerprint(args);
    if (fp == null) return fn.apply(this, args);
    const key = name + "|" + fp;
    const live = pending.get(key);
    if (live) return live;
    const p = Promise.resolve(fn.apply(this, args));
    pending.set(key, p);
    const clear = () => { if (pending.get(key) === p) pending.delete(key); };
    p.then(clear, clear);
    return p;
  }));
}
