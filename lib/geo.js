// lib/geo.js — the distance between two points, in one place. Everything that measures the ground asks here; the
// database's km_between (0369) uses the same radius, so a distance does not change with the screen it is shown on.
// A point is { lat, lng } or [lat, lng]. Metric: a screen turns it into the climber's units (uDistMi and friends).

import { KM_PER_MI } from "./unitFactors.js";

/** The Earth's mean radius, km (IUGG). */
export const EARTH_KM = 6371.0088;
/** Metres in one degree of latitude. */
export const M_PER_DEG = (EARTH_KM * 1000 * Math.PI) / 180;
const RAD = Math.PI / 180;

/** Great-circle kilometres. @param {number} lat1 @param {number} lng1 @param {number} lat2 @param {number} lng2 */
export function kmBetween(lat1, lng1, lat2, lng2) {
  const s1 = Math.sin(((lat2 - lat1) * RAD) / 2), s2 = Math.sin(((lng2 - lng1) * RAD) / 2);
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(s1 * s1 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * s2 * s2)));
}

/** Any row that carries lat and lng, or a pair. @typedef {object | ReadonlyArray<number>} GeoPoint */
/** @param {GeoPoint} p @returns {[number, number]} */
const at = (p) => (Array.isArray(p) ? [+p[0], +p[1]] : [+(/** @type {any} */ (p)).lat, +(/** @type {any} */ (p)).lng]);

/** @param {GeoPoint} a @param {GeoPoint} b */
export function kmApart(a, b) { const [p, q] = at(a), [r, s] = at(b); return kmBetween(p, q, r, s); }
/** @param {GeoPoint} a @param {GeoPoint} b */
export function metresBetween(a, b) { return kmApart(a, b) * 1000; }
/** @param {GeoPoint} a @param {GeoPoint} b */
export function milesBetween(a, b) { return kmApart(a, b) / KM_PER_MI; }
