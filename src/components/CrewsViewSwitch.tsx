import { C } from "../../ClimbMatchCore.jsx";
import { VIEW_TAB } from "../../lib/buttonStyles.js";

/** Which half of the Crews tab is showing. */
export type CrewsView = "mine" | "find";

interface CrewsViewSwitchProps {
  view: CrewsView;
  /** Mine: the climber's own crews (tab "crew"). Find: open crews and climbers (tab "discover"). */
  onPick: (view: CrewsView) => void;
  /** Space under the switch. 0 when it closes a contour band, so the underline sits on the band's edge. */
  mb?: number;
}

/**
 * The Crews tab's two views, Mine · Find (owner 2026-12-02: Partners and Crews are ONE bar tab;
 * the crew, a plan, is the unit and a partner is how you fill one). Two words with an orange
 * underline under the one showing (owner 2026-12-25, from a mockup; `VIEW_TAB`), not two wide navy
 * boxes with icons. Both screens draw it at their top; Friends and Requests, which open from the
 * Menu, do not.
 */
export default function CrewsViewSwitch({ view, onPick, mb = 12 }: CrewsViewSwitchProps) {
  const opts: [CrewsView, string][] = [["mine", "Mine"], ["find", "Find"]];
  return <div role="group" aria-label="Crews view" data-crews-view={view} style={{ display: "flex", gap: 24, marginBottom: mb }}>{opts.map(x => {
    const on = view === x[0];
    return <button key={x[0]} onClick={() => onPick(x[0])} aria-current={on ? "true" : undefined} style={VIEW_TAB(C, on)}>{x[1]}</button>;
  })}</div>;
}
