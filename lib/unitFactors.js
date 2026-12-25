// lib/unitFactors.js — the conversion factors, once. Lengths are defined exactly in metres (1 mi = 1609.344 m,
// 1 in = 25.4 mm); feet per metre keeps the five decimals every stored height was converted with. Screens show a
// climber's units through core's uElev / uDistMi / uDist, not by using these directly.
export const FT_PER_M = 3.28084;
export const KM_PER_MI = 1.609344;
export const FT_PER_MI = 5280;
export const MM_PER_IN = 25.4;
