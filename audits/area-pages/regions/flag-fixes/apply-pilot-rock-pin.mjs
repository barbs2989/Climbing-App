// Preview: node <this>   Write: node <this> --apply   (hold a dbslot first)
// Pilot Rock (KY) was pinned about 39 km away. Its summit is on the Todd-Christian county line, where its four faces already sit.
import { runDataJob } from "../../../../scripts/lib/data-job.mjs";
await runDataJob({ job: "pilot-rock-pin", table: "areas", plan: [
  { id: "ky_pilot_rock", expect: { name: "Pilot Rock", lat: 37.1056, lng: -87.6566 }, set: { lat: 36.92101, lng: -87.28636 } },
] });
