import LinkUps from "../../lib/LinkUps.jsx";
import PairsWellWith from "./PairsWellWith.tsx";
import type { PairsWellWithProps } from "./PairsWellWith.tsx";
import { USE_DB } from "../../lib/supabase.js";
import { useRouteLinkUps } from "../../lib/db.js";

/** LINK-UPS, ONE section (owner, 2026-12-17: "Pairs well with and link-ups aren't the same thing ... maybe we should combine those two into one; we still need the suggestion box"). The researched multi-peak link-ups come first (lib/LinkUps.jsx, route_link_ups); under them the climber-suggested, researched and same-day pairings with the "suggest a peak" box (PairsWellWith, which takes the section header itself when there is no researched link-up to lead). Both read the same stores as before. Not on crags: the climbs beside a crag route ARE the trip. */
export type LinkUpsAndPairsProps = PairsWellWithProps;
export default function LinkUpsAndPairs({ route, onOpenRoute, notify }: LinkUpsAndPairsProps) {
  const q = useRouteLinkUps(USE_DB ? route.id : null);
  const leads = !!(q.isError || (q.data && q.data.length));
  return <>
    <LinkUps route={route} onOpenRoute={onOpenRoute} />
    <PairsWellWith route={route} onOpenRoute={onOpenRoute} notify={notify} underLinkUps={leads} />
  </>;
}
