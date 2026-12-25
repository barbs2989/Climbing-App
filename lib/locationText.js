// lib/locationText.js — is a stored `routes.location` WHERE THE LINE IS, or only the name of the place it is filed under?
//
// `location` (0243) is where a line starts on its wall or face: "Toe of the buttress, left of the big corner". An import
// wrote the area path into it instead on about 1,200 mountain routes ("Concord Tower, Liberty Bell Group, Washington"),
// which the page already prints as the route's place. Those are not shown as a Location (audit, 2026-12-25).

const norm = (s) => String(s || "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/**
 * True when every comma-separated part of `loc` is the name of the route's own area, an area above it, or its state.
 * @param {unknown} loc
 * @param {{ _dbArea?: { name?: string|null, chain?: ReadonlyArray<string>|null, stateName?: string|null, parentName?: string|null, region?: string|null } | null } | null | undefined} route
 */
export function isAreaCrumb(loc, route) {
  const parts = String(loc || "").split(",").map(norm).filter(Boolean);
  if (!parts.length) return false;
  const a = (route && route._dbArea) || null;
  if (!a) return false;
  const names = new Set([a.name, a.stateName, a.parentName, a.region].concat(a.chain || []).map(norm).filter(Boolean));
  if (parts.every((p) => names.has(p))) return true;
  // The chain an embed carries stops four areas up: a path that opens with the area and closes with the state is one too.
  return parts.length >= 2 && parts[0] === norm(a.name) && parts[parts.length - 1] === norm(a.stateName);
}

/** The location to print, or "" when there is none or it only names the area. @param {any} route */
export function routeLocationText(route) {
  const loc = String((route && route.location) || "").trim();
  return loc && !isAreaCrumb(loc, route) ? loc : "";
}
