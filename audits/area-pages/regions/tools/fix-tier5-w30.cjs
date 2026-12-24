// Tier 5-9 wave 30: r1441-r1449 review. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const b = load(1444);
const o = "and lower down, and it is even more obscure than they are, so expect solitude along with some fair crack climbing.";
if (!b.co_spoof_rock || !b.co_spoof_rock.blurb.includes(o)) throw new Error("missing spoof");
b.co_spoof_rock.blurb = b.co_spoof_rock.blurb.replace(o, "and lower down, and it has some fair crack climbing.");
save(1444, b);
console.log("ok");
