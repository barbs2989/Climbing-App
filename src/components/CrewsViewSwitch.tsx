import { C } from "../../ClimbMatchCore.jsx";
import ActionIcon from "./ActionIcon.tsx";

/** Which half of the Crews tab is showing. */
export type CrewsView = "mine" | "find";

interface CrewsViewSwitchProps {
  view: CrewsView;
  /** Mine: the climber's own crews (tab "crew"). Find: open crews and climbers (tab "discover"). */
  onPick: (view: CrewsView) => void;
}

/**
 * The Crews tab's two views, Mine · Find (owner 2026-12-02: Partners and Crews are ONE bar tab;
 * the crew, a plan, is the unit and a partner is how you fill one). Drawn as the Logbook's
 * sub-tab strip is, so the app has one look for a tab split in two. Both screens draw it at
 * their top; Friends and Requests, which open from the Menu, do not.
 */
export default function CrewsViewSwitch({ view, onPick }: CrewsViewSwitchProps) {
  const opts: [CrewsView, string, string][] = [["mine", "Mine", "crews"], ["find", "Find", "search"]];
  return <div role="group" aria-label="Crews view" data-crews-view={view} style={{ display: "flex", gap: 8, marginBottom: 16 }}>{opts.map(x => {
    const on = view === x[0];
    return <button key={x[0]} onClick={() => onPick(x[0])} aria-current={on ? "true" : undefined} style={{ flex: "1 1 0", minHeight: 44, padding: "8px 4px", borderRadius: 12, border: "1.5px solid " + (on ? C.blue : C.border), background: on ? C.blueBg : C.surface, color: on ? C.onSolid : C.textSub, cursor: "pointer", fontSize: 13, fontWeight: on ? "700" : "500", whiteSpace: "nowrap", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}><ActionIcon name={x[2]} size={15} color={on ? C.blue : C.textSub} /><span>{x[1]}</span></button>;
  })}</div>;
}
