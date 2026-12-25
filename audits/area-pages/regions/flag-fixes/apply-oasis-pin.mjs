// Preview: node <this>   Write: node <this> --apply   (hold a dbslot first)
// The Oasis is private land and its exact spot is shared only with coalition members, so the pin is the west edge of
// Mammoth Cave National Park, marked approximate. Seven of its areas sat on a pin in Bowling Green; The Oasis had none.
import { runDataJob } from "../../../../scripts/lib/data-job.mjs";
const set = { lat: 37.243, lng: -86.28, coords_approx: true };
const old = { lat: 36.99405, lng: -86.44532, coords_approx: false };
const kids = { ky_opies_alcove: "Opies Alcove", ky_tsunami_wall: "Tsunami Wall", ky_spring_slabs: "Spring Slabs", ky_wonder_wall: "Wonder Wall", ky_party_slab: "Party Slab", ky_nova_prow: "Nova Prow", ky_groovy_boulder: "Groovy Boulder" };
const plan = [
  { id: "ky_the_oasis", expect: { name: "The Oasis", lat: null, lng: null, coords_approx: false }, set },
  ...Object.entries(kids).map(([id, name]) => ({ id, expect: { name, ...old }, set })),
];
await runDataJob({ job: "oasis-pin", table: "areas", plan });
