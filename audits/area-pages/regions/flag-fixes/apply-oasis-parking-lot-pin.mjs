// Preview: node <this>   Write: node <this> --apply   (hold a dbslot first)
// The last Oasis area with no pin: gets the same approximate park-edge point as The Oasis (see apply-oasis-pin.mjs).
import { runDataJob } from "../../../../scripts/lib/data-job.mjs";
await runDataJob({ job: "oasis-parking-lot-pin", table: "areas", plan: [
  { id: "ky_parking_lot", expect: { name: "Parking Lot", parent_id: "ky_the_oasis", lat: null, lng: null }, set: { lat: 37.243, lng: -86.28, coords_approx: true } },
] });
