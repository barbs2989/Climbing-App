// "virtual:system-map" — the Review desk's System map, handed to the desk's code at build time.
//
// The map is not a file in the repo. scripts/build-system-map.mjs reads it off the code, and this plugin serves
// what it reads as a module, so the chart the owner sees is the app as it was built: there is no generated file to
// go stale, and no pull request that adds a table or a screen has to regenerate one. The same function is what the
// agent team's manager calls on every pass (scripts/system-watch.mjs).
//
// A thing on no part of the map does not stop a dev server here (it warns): `npm run check:system-map`, in the
// build's guards, is what fails the build for it.
import { buildSystemMap } from "../build-system-map.mjs";

const ID = "virtual:system-map", RESOLVED = "\0" + ID;
export function systemMapPlugin() {
  return {
    name: "climbmatch-system-map",
    resolveId(id) { return id === ID ? RESOLVED : null; },
    load(id) {
      if (id !== RESOLVED) return null;
      const { map, errors } = buildSystemMap();
      for (const e of errors) this.warn("System map: " + e);
      return "export default " + JSON.stringify(map) + ";";
    },
  };
}
