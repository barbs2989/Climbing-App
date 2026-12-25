-- Drop 51 of the 61 partial indexes 0387 put on `routes`.
--
-- 0387 made one `routes (id) where <col> is not null` per column so that one guard,
-- check:field-renders, could sample 8 rows a column without walking 315k rows. That guard now
-- reads the public nightly snapshot and never touches the database.
--
-- What they cost, measured 2026-12-24 with scripts/oneoff/measure-routes-nn-index-cost.mjs (14,230
-- real climbs, the same one-row updates with and without the 61): filling one of these columns
-- could never take Postgres's cheap in-page path (0% against 50-55%), because a column named even
-- in an index's CONDITION rules it out; it wrote 2.0-2.5 times the log, and 4 to 7 times the
-- records. In production they held 28 MB and had been read 150 times since the restart, against 322,747
-- reads of the other 16.
--
-- TEN STAY, each because a check or audit still filters the whole catalog on that one column in id
-- order, which without the index is the full walk 0387 was written to stop: approach_logistics,
-- approach_variants, bivy, gpx, itinerary, partner_requirements, rappel_count_note, rappel_detail,
-- seasonal_guidance, waypoints.
--
-- To put one back: create index concurrently routes_<col>_nn_idx on public.routes (id) where <col> is not null;

-- A drop waits for every read of `routes` in flight, and new reads queue behind it. Give up after
-- 3 s rather than hold the app; nothing is half-done, and the file can simply be run again.
begin;
set local lock_timeout = '3s';

drop index if exists public.routes_access_nn_idx;
drop index if exists public.routes_alt_names_nn_idx;
drop index if exists public.routes_anchor_nn_idx;
drop index if exists public.routes_approach_nn_idx;
drop index if exists public.routes_best_season_nn_idx;
drop index if exists public.routes_beta_nn_idx;
drop index if exists public.routes_bolts_nn_idx;
drop index if exists public.routes_climate_nn_idx;
drop index if exists public.routes_climbing_route_nn_idx;
drop index if exists public.routes_comms_nn_idx;
drop index if exists public.routes_corrections_nn_idx;
drop index if exists public.routes_crowds_nn_idx;
drop index if exists public.routes_crux_nn_idx;
drop index if exists public.routes_data_quality_nn_idx;
drop index if exists public.routes_descent_nn_idx;
drop index if exists public.routes_descent_text_nn_idx;
drop index if exists public.routes_description_nn_idx;
drop index if exists public.routes_detailed_rack_nn_idx;
drop index if exists public.routes_difficulty_nn_idx;
drop index if exists public.routes_elev_pts_nn_idx;
drop index if exists public.routes_emergency_nn_idx;
drop index if exists public.routes_face_nn_idx;
drop index if exists public.routes_ffa_nn_idx;
drop index if exists public.routes_fwa_nn_idx;
drop index if exists public.routes_gear_nn_idx;
drop index if exists public.routes_gear_confidence_nn_idx;
drop index if exists public.routes_guide_stars_nn_idx;
drop index if exists public.routes_hazards_nn_idx;
drop index if exists public.routes_landing_nn_idx;
drop index if exists public.routes_lists_nn_idx;
drop index if exists public.routes_location_nn_idx;
drop index if exists public.routes_obj_haz_nn_idx;
drop index if exists public.routes_overview_nn_idx;
drop index if exists public.routes_pads_nn_idx;
drop index if exists public.routes_permit_nn_idx;
drop index if exists public.routes_pitch_detail_nn_idx;
drop index if exists public.routes_pro_needs_nn_idx;
drop index if exists public.routes_pro_tips_nn_idx;
drop index if exists public.routes_prot_rating_nn_idx;
drop index if exists public.routes_road_nn_idx;
drop index if exists public.routes_rock_nn_idx;
drop index if exists public.routes_rope_note_nn_idx;
drop index if exists public.routes_season_nn_idx;
drop index if exists public.routes_seasonal_hazards_nn_idx;
drop index if exists public.routes_sling_rack_nn_idx;
drop index if exists public.routes_start_type_nn_idx;
drop index if exists public.routes_timing_nn_idx;
drop index if exists public.routes_variations_nn_idx;
drop index if exists public.routes_verif_nn_idx;
drop index if exists public.routes_watch_out_nn_idx;
drop index if exists public.routes_what_to_bring_nn_idx;

commit;
