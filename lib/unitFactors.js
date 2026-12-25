// lib/unitFactors.js — the conversion factors, once. Lengths are defined exactly in metres (1 mi = 1609.344 m,
// 1 in = 25.4 mm); feet per metre keeps the five decimals every stored height was converted with. Screens show a
// climber's units through core's uElev / uDistMi / uDist, not by using these directly.
export const FT_PER_M = 3.28084;
export const KM_PER_MI = 1.609344;
export const FT_PER_MI = 5280;
export const MM_PER_IN = 25.4;

/* A LENGTH STORED IN WHOLE METRES, BACK IN FEET (owner note, 2026-12-25: the Cassin Ridge's 8,000 ft read "7,999 ft").
   routes.length_m is an integer, and most lengths were published in feet: 8,000 ft is stored as 2,438 m, and 2,438 m
   times 3.28084 is 7,998.7. A whole metre covers about 3.3 ft, so several foot figures store as the same metre count;
   the one a guidebook printed is the ROUNDEST of them. This returns the roundest foot figure (to 100, 50, 10, then 5)
   that still stores as exactly `m`, so converting it back to metres gives `m` again and a metric reader sees no change. */
export function ftFromWholeMetres(m) {
  const n = Number(m);
  if (!Number.isFinite(n)) return null;
  const ft = n * FT_PER_M;
  if (n !== Math.round(n) || n <= 0) return Math.round(ft);
  for (const step of [100, 50, 10, 5]) { const c = Math.round(ft / step) * step; if (c > 0 && Math.round(c / FT_PER_M) === n) return c; }
  return Math.round(ft);
}
