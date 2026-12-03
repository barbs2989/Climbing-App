// WHERE AN AREA-LEVEL FEED BELONGS (owner, 2026-12-02: "Latest from this area should not be on the state area page.
// It needs to be a little bit more focused ... the North Cascades would be a good area page to have that section").
//
// The world, a country and a state are too wide for one. So is a FILING GROUPING: a division a state's crags are filed
// under that no climber names as where they are going (Washington's "Northwest Region", "Southern Arizona",
// Connecticut's "Western Coastal Slope"). Those carry `areas.is_grouping` (0556), set from a reviewed list:
// audits/area-groupings/2026-12-02.md, which also says why no size rule could decide it. Every other area keeps the
// card, however big: North Cascades, Banff, Lake Tahoe, a single crag.

const TOO_WIDE = ["world", "country", "state"];

/**
 * Does this area page show "Latest from this area"?
 * @param {{ area_type?: string | null, is_grouping?: boolean | null } | null | undefined} area
 * @returns {boolean}
 */
export function showsLatestReports(area) {
  if (!area) return false;
  return !TOO_WIDE.includes(String(area.area_type || "")) && area.is_grouping !== true;
}
