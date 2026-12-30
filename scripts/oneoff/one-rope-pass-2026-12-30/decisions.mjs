// One decision per route that audit:rappel-one-rope named on 2026-12-30 (197 routes). Read by build-plan.mjs.
//
//   CLEAR   the stored station list is a two-rope sequence (a station past 37 m, or its notes say two ropes): the
//           list is removed. `rappels` becomes the fixed sentence (H) unless it is given here, or already says what
//           one rope does.
//   REWORD  the list (or the line) already describes a single-rope way down beside a two-rope option: the two-rope
//           option is taken out and the rest kept. Every fact in a new sentence is one the row already stated.
export const H = "A single rope does not reach the stations on this descent, and no single-rope stations are recorded.";
const KEEP = Symbol("keep the stored rappels line");

// Routes with a station past 37 m (60). Default: CLEAR, rappels = H when empty. Only the exceptions are listed.
export const LONG = {
  ab_7_the_bowl_and_red_shirt_gray_scale: KEEP,              // "a 70 m rope gets down the route" is the one-rope answer
  ut_lonely_vigil: KEEP,                                      // the line describes the single-rope descent; the list was the two-rope one
  ca_east_buttress_super_grey_pinnacle: "Descend by rappels, the last off a tree above the first pitch. " + H,
  ca_hermaphrodite_flake: "Descend on foot, down and to the left, or rappel to the sandy ledge. " + H,
  co_the_horse_and_pony_show: H,
  qc_1_gauche_la_l_gende_personelle: H,
  vt_lower_ragnarock_rainbow_connection: H,
  mt_the_unnamed_wall_bingo_world: "A tree serves as the anchor for a single rappel of 40 m; a 70 m rope does not reach.",
  az_full_circle_2: "The third rappel is longer than a 70 m rope reaches; an 80 m rope reaches the pitch 2 anchor.",
  bc_south_gully_the_opal: "An 80 m rope gets down the route.",
};

// Routes whose station list is within one rope's lengths but whose notes describe two ropes (74).
const CLEAR = "clear";
export const LISTS = {
  ab_7_the_bowl_and_red_shirt_life_in_colour: CLEAR, ab_james_pass_nachtmahr: CLEAR, az_coyote_tower: CLEAR, az_diagonemesis: CLEAR,
  az_duck_for_cover: CLEAR, az_hanging_gardens: CLEAR, az_mush_heads_mush_heads: CLEAR, az_north_face_10: CLEAR, az_rink_kudo: CLEAR,
  az_sedona_s_scenic_cruise: CLEAR, az_snort_wall_the_the_snort_wall: CLEAR, az_the_fisher_king_2: CLEAR, az_the_out_of_towners: CLEAR,
  az_the_prosecutor: CLEAR, az_the_shmotem_pole: CLEAR, ca_arches_terrace_direct: CLEAR, ca_direct_action: CLEAR,
  ca_freestone_geek_towers_left: CLEAR, ca_gemini_cracks: CLEAR, co_ames_wall_2_ames_ice_hose: CLEAR,
  co_black_canyon_national_park_ice_shadowfax: CLEAR, co_cloak_of_the_wolf: CLEAR, co_colonel_rhombus: CLEAR,
  co_cottonwood_creek_sherman_to_cuba_gulch_2_sherman_climb: CLEAR, co_dairygold: CLEAR, co_defcon_1: CLEAR, co_denouement: CLEAR,
  co_doppelg_nger: CLEAR, co_eagle_tower_mother_lover: CLEAR, co_high_lonesome: CLEAR, co_monolith_spire_dewar_dihedral: CLEAR,
  co_monument_canyon_rainbow_tower: CLEAR, co_otto_s_route: CLEAR,
  co_tiara_rado_south_oompah_tower_ethan_putterman_and_the_chocolate_factory: CLEAR, mt_genesis_area_zack_attack: CLEAR,
  nh_cannon_ice_climbs_omega: CLEAR, nh_inferno: CLEAR, nh_old_route_direct: CLEAR, nm_west_face_2: CLEAR, nv_bighorn_buttress: CLEAR,
  nv_forbidden_fruit: CLEAR, ny_center_of_progress_whisper_to_jesus: CLEAR, ny_spirit_of_adventure: CLEAR,
  or_illumination_rock_2_skylight: CLEAR, or_k_9_shanghai: CLEAR, or_ne_face_5_11a_or_5_8_c2: CLEAR, sd_international_chimney: CLEAR,
  sd_mark_and_tim_s_excellent_adventure: CLEAR, tx_mark_of_the_beast: CLEAR, ut_direct_south_face: CLEAR, ut_in_search_of_suds: CLEAR,
  ut_kachina_tower_south: CLEAR, ut_kor_route: CLEAR, ut_longbow_chimney: CLEAR, ut_santaquin_canyon_ice_angel_of_fear: CLEAR,
  ut_the_kennel_no_bark_all_beak: CLEAR, ut_the_shadow_of_fear: CLEAR, ut_the_weasel_formation_little_weasel_spire: CLEAR,
  ut_trail_of_the_navajo: CLEAR,
  // CLEAR, with the line given because the stored one is neither empty nor the fixed sentence
  az_ten_years_after: { clear: "Rappel off a slung pointed flake where pitch four ends. " + H },
  ny_hard_times_2: { clear: KEEP },                           // "Walk down the big depression ...; one 75 ft rappel reaches the base" is the one-rope way
  ny_potter_mountain_cliff_wild_things_wall_link_up: { clear: H },
  sd_the_buck_stops_here_aka_the_truman_motto: { clear: H },
  ut_south_six_shooter_peak_south_face: { clear: "Two rappels. " + H },
  // REWORD: the list already holds a single-rope way down
  co_diagonal_2: { reword: [
    { n: 1, field: "notes", to: "A single 60 m rope reaches the first belay station. Do not aim for the tree that looks reachable; it is not." },
    { n: 2, field: "notes", to: "A single 60 m rope reaches downclimbable terrain above the ground." }] },
  co_portal: { reword: [{ n: 3, field: "notes", to: "Needs a 70 m rope to reach a big ledge with a fixed rap point on a huge flake." }] },
  co_ship_of_fools: { reword: [{ n: 3, field: "notes", to: "Rappel 115 feet to a big ledge; a 70 m rope is needed." }] },
  ca_steppin_out_2: { reword: [{ n: 3, field: "notes", to: "A stretched 70 m rope reaches the ground. A four-rappel descent with a 60 m rope is an alternative." }] },
  ny_madame_grunnebaum_s_wulst: { reword: [{ n: 2, field: "notes", to: "Second rappel to the ground." }] },
  ny_the_last_will_be_first: { reword: [{ n: 2, field: "notes", to: "A single rope reaches a third bolted station." }] },
  sd_spire_one_east_chimney: { reword: [{ n: 2, field: "notes", to: "About 110 feet. A 70 m rope just reaches with a few feet to spare; a 60 m rope does not." }] },
  wa_orange_wall_heart_of_stone: { reword: [{ n: 1, field: "notes", to: "With one 70 m rope, rappel to the anchor added at the top of pitch 4." }] },
  wa_the_bad_and_the_ugly_finished_business: { reword: [{ n: 2, field: "notes", to: "On a single 70 m rope, to a bolted anchor by a tree and then one more rappel to the gully." }] },
  wy_the_sphinx_tower_antigone: { reword: [{ n: 2, field: "notes", to: "Another rope-stretching rappel reaches the ground, uphill of the route start." }] },
};

// Routes with no station list whose Rappels line names two ropes (63): the new line.
export const LINES = {
  ab_gobi_buttress_gobi_65: H,
  az_hall_of_legends_mid_leap_dahteste: "Rappel-in access requires an 80 m rope; climb out and lower or rappel from the top anchor.",
  az_midori_corner: "Rappel from the Impaired Rendition anchors to the north; use care reaching them. " + H,
  az_no_sweat_arete: H,
  az_ranger_danger_wall_chinatown: H,
  az_stoner_s_boner: "One 70 m rope reaches; with a 60 m rope downclimb the final 10–20 ft.",
  bc_south_gully_mushy_peas: "One 70 m rope is required.",
  bc_yak_peak_beckey_route_speedway: H + " The east-side summit walk-off is another option.",
  bc_yak_peak_somwow_seven_one_move_wonders_of_the_world: "Rappel from chained stations. " + H,
  ca_alley_wall_intrepid_voyage: "One 70 m rope is required.",
  ca_attitude_is_everything: H,
  ca_bush_the_imbecile_tranquility_wall: H,
  ca_grand_central: H + " Pitch 6 has no anchor and requires walking off.",
  ca_granitology: H,
  ca_keeler_needle_keelhaul: H,
  ca_king_for_a_day: "With one 60 m rope, swing left to the neighboring anchors.",
  ca_king_wall_big_white_spot: H,
  ca_nowhere_man: "A 70 m rope only just reaches the ground.",
  ca_pennyroyal_arches_disorderly_conduct: H,
  ca_pinky_paralysis: "Two single-rope rappels from the chains.",
  ca_the_regular_route_castle_rock_spire: "Rappel descent.",
  ca_tony_s_pony: H,
  ca_tree_root: H + " Use the anchors rather than trees.",
  ca_upper_poison_dome_south_face_kiss_of_the_spider_woman: "Use a 70 m rope for rappelling.",
  co_ankar_gate: H,
  co_arrowplane: H,
  co_bihedral_arete: "Two rappels on one 60 m rope.",
  co_chicken_rock_down_on_my_cluck: "Two rappels.",
  co_flora_dora: H,
  co_holy_cross_notch_mountain_dismas: "V-thread rappel. " + H,
  co_northwest_rib: H,
  co_silently_indirect: "Rappel from the top of Sweet Sunday Serenade. " + H,
  co_waking_life: "A single rope reaches the top of pitch one.",
  co_warpath: H,
  id_fjl_aka_standard_route: "Rappel from bolt-and-chain anchors. " + H,
  id_red_rib: H,
  id_too_much_fun: "An 80 m rope works for rappelling.",
  mt_leap_of_faith: "Bolted anchors with rappel hardware. " + H,
  nc_have_and_not_need: H,
  nc_john_rock_john_s_dirty_secret: H,
  nc_raise_hell: "Fixed gear. " + H,
  nh_future_shock: "Rappel from the ledge. " + H,
  nh_girdle_traverse_of_whitehorse_ledge: "One rappel of 30 m.",
  nv_plein_air: H,
  ny_groovitational_pull: H,
  ny_outback_slab_adam_max_link_up: H,
  ny_pegasus: H,
  ny_tailwinds: H,
  or_limpy_express_line: H + " Some stations have chains and others need added webbing.",
  qc_c_arabesque_arabesque: "A single rope makes the rappels; a longer one is preferable.",
  sd_barber_dihedral: "Bolted anchor. " + H,
  sd_garfield_s_forgiven_affair: "With one rope, traverse to the Garfield Goes to WA rappel anchors.",
  sd_pack_rat_peak_pack_rat_peak_conn_route_aka_cider_jug: "The anchor is one modern bolt backed up by a fixed nut. " + H,
  sd_political_prowness: H,
  sd_roadside_plum: H,
  ut_1200_of_more_fun: "One 60 m rope for the gully descent.",
  ut_angel_s_ladder: H,
  ut_enigma_campground_route: "With one rope, rappel from a single bolt.",
  ut_enter_the_dragon_2: H,
  ut_kinabalu: "A 70 m rope is best.",
  ut_moab_s_super_crack: H,
  ut_no_recess: "One 70 m rope reaches the top of Baked Bean Sandwich.",
  ut_the_bishop_2: "Rappel from the two summit rappel bolts. " + H,
};
export { KEEP, CLEAR };
