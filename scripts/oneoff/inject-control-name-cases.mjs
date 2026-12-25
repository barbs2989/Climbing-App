#!/usr/bin/env node
// Planted bugs for check:control-names: a button with no name, and a switch that does not say what it is, what it is
// set to, or what it turns on.
//   node scripts/oneoff/inject-control-name-cases.mjs
import { runPlantedBugs } from "../lib/planted-bugs.mjs";

const PRIVACY = "src/components/SettingsPrivacySheet.tsx";
const SWITCH = "src/components/Switch.tsx";

runPlantedBugs({
  guard: "scripts/check-control-names.mjs",
  cases: [
    // The real one: the leaderboards switch had no name.
    { name: "a switch with no label", file: PRIVACY, find: ' label="Show me on leaderboards"', repl: "", expect: /a <Switch> with no label/ },
    { name: "the shared switch stops saying what it is set to", file: SWITCH, find: " aria-checked={on}", repl: "", expect: /has lost its aria-checked/ },
    { name: "the shared switch stops saying it is a switch", file: SWITCH, find: ' role="switch"', repl: "", expect: /has lost its role="switch"/ },
    { name: "the shared switch drops the label it was given", file: SWITCH, find: " aria-label={label}", repl: "", expect: /has lost its aria-label/ },
    { name: "a switch drawn by hand again", file: PRIVACY, find: "<Switch C={C} on={showOnRanks}", repl: '<button aria-label="x" style={{width:46,height:26,borderRadius:13}}/><Switch C={C} on={showOnRanks}', expect: /a switch drawn by hand/ },
    // Both the name and the arrow go, so the button is genuinely nameless: the arrow alone counts as text.
    { name: "a back button's name is what passes it", file: "src/components/RoutesTab.tsx",
      find: '<button title="Back" aria-label="Back" onClick={()=>setRouteView("areas")} style={POP_BACK}>{"\u2190"}</button>',
      repl: '<button onClick={()=>setRouteView("areas")} data-inj="1" style={POP_BACK}>{<ActionIcon name="back" size={14}/>}</button>', expect: /announce NO NAME/ },
    { name: "aria-pressed is a state too", file: SWITCH, find: "aria-checked={on}", repl: "aria-pressed={on}", expect: null },
  ],
});
