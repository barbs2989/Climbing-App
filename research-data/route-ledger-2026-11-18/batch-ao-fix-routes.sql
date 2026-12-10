-- Research batch fixes (2026-11-18): enrich:apply cannot write — routes. Old value in every WHERE.
begin;

-- length_m is empty. MP states Trad, 60 ft (18 m). Single source (length). The length is this start's own, to the pedestal belay.
update routes set length_m = 18 where id = 'wa_index_archeology' and length_m is null;

-- bolts is empty. MP's protection field states three bolts (a lower one added during the 2019 clean-up). Single source (bolts).
update routes set bolts = 3 where id = 'wa_index_archeology' and bolts is null;

-- anchor is empty. MP: it finishes at the 3-bolt anchor atop Beetle Bailey P1, reached by an easy scramble from the pedestal. '3-bolt anchor' is already stored on other routes (house spelling). Singl
update routes set anchor = $q$3-bolt anchor$q$ where id = 'wa_index_archeology' and anchor is null;

-- gear is empty. MP protection: three bolts and a finger-size cam for a horizontal crack. Single source (rack).
update routes set gear = array['quickdraws for 3 bolts','finger-size cam']::text[] where id = 'wa_index_archeology' and gear is null;

-- access is null. Brief AO: batch AN read both layers at Beetle Bailey Slab (47.81692,-121.57748) on 2026-12-09: the WA State Parks boundary layer returns 'Forks of the Sky, State Park Property'; the
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_msk' and access is null;

-- access is null. Brief AO: batch AN read both layers at Beetle Bailey Slab (47.81692,-121.57748) on 2026-12-09: the WA State Parks boundary layer returns 'Forks of the Sky, State Park Property'; the
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_village_idiot' and access is null;

-- bolts is empty. MP: one bolt on the lower section, added July 2025 with permission from a member of the FA team. Single source (bolts).
update routes set bolts = 1 where id = 'wa_beetle_bailey_slab_village_idiot' and bolts is null;

-- anchor is empty. MP: Mussy hooks at the top; an MP update (July 2025) says a dedicated anchor with Mussies was installed. The bolt count is not stated, so the house spelling 'Bolted anchor' is used
update routes set anchor = $q$Bolted anchor$q$ where id = 'wa_beetle_bailey_slab_village_idiot' and anchor is null;

-- gear is empty. MP protection: mostly finger-size and smaller gear, plus the one bolt. Single source (rack).
update routes set gear = array['finger-size and smaller cams']::text[] where id = 'wa_beetle_bailey_slab_village_idiot' and gear is null;

-- access is null. Brief AO: batch AN read both layers at Beetle Bailey Slab (47.81692,-121.57748) on 2026-12-09: the WA State Parks boundary layer returns 'Forks of the Sky, State Park Property'; the
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_rope_eating_mice' and access is null;

-- gear is empty. MP protection: 9 quickdraws and a single rack to #1. Single source (rack).
update routes set gear = array['9 quickdraws','single rack to #1']::text[] where id = 'wa_beetle_bailey_slab_rope_eating_mice' and gear is null;

-- access is null. Brief AO section 2: batch AN read both layers at Beetle Bailey Slab's own coordinate (47.81692,-121.57748) on 2026-12-09: the WA State Parks boundary layer returns Forks of the Sky 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_from_the_ground_up' and access is null;

-- gear is empty. MP protection: a small and a medium cam for the start (on 36 Volts), optionally one more small cam and a long sling above the first anchor; bolts after that. Single source (rack).
update routes set gear = array['quickdraws','a small and a medium cam for the start','an extra small cam and a long sling (optional)']::text[] where id = 'wa_beetle_bailey_slab_from_the_ground_up' and gear is null;

-- access is null. Brief AO section 2: batch AN read both layers at Beetle Bailey Slab's own coordinate (47.81692,-121.57748) on 2026-12-09: the WA State Parks boundary layer returns Forks of the Sky 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_drunken_master' and access is null;

-- gear is empty. MP protection: bolts only (generously bolted). Single source (rack).
update routes set gear = array['quickdraws']::text[] where id = 'wa_beetle_bailey_slab_drunken_master' and gear is null;

-- access is null. Brief AO section 2: batch AN read both layers at Beetle Bailey Slab's own coordinate (47.81692,-121.57748) on 2026-12-09: the WA State Parks boundary layer returns Forks of the Sky 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_tommy_dutra_memorial_route' and access is null;

-- gear is empty. MP protection: hand-sized cams and bolts. theCrag: the shared short-version start takes one or two hand-sized pieces for the splitter below its anchor.
update routes set gear = array['quickdraws','1-2 hand-size cams']::text[] where id = 'wa_beetle_bailey_slab_tommy_dutra_memorial_route' and gear is null;

-- access is null. Brief AO section 2: batch AN read both layers at Beetle Bailey Slab's own coordinate (47.81692,-121.57748) on 2026-12-09: the WA State Parks boundary layer returns Forks of the Sky 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_tommy_dutra_memorial_route_short' and access is null;

-- bolts is empty. theCrag's route page states Bolts: 6 (mostly bolted, mixed). MP's protection (6 quickdraws plus cams) is consistent but gives draws, not bolts, so the count rests on theCrag alone (
update routes set bolts = 6 where id = 'wa_beetle_bailey_slab_tommy_dutra_memorial_route_short' and bolts is null;

-- gear is empty. MP protection: 6 quickdraws plus single cams 0.5 to 2. theCrag agrees on hand-size pieces for the splitter below the anchor.
update routes set gear = array['6 quickdraws','single cams 0.5 to 2']::text[] where id = 'wa_beetle_bailey_slab_tommy_dutra_memorial_route_short' and gear is null;

-- access is null. Brief AO section 2: batch AN read both layers at Beetle Bailey Slab's own coordinate (47.81692,-121.57748) on 2026-12-09: the WA State Parks boundary layer returns Forks of the Sky 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_master_wong_s_super_sad_day' and access is null;

-- gear is empty. MP protection: bolts only. theCrag: bolted. Rack.
update routes set gear = array['quickdraws']::text[] where id = 'wa_beetle_bailey_slab_master_wong_s_super_sad_day' and gear is null;

-- access is null. Brief AO section 2: batch AN read both layers at Beetle Bailey Slab's own coordinate (47.81692,-121.57748) on 2026-12-09: the WA State Parks boundary layer returns Forks of the Sky 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_master_wong_short' and access is null;

-- bolts is empty. MP protection states 8 bolts. Single source (bolts); theCrag says generously bolted with no count.
update routes set bolts = 8 where id = 'wa_beetle_bailey_slab_master_wong_short' and bolts is null;

-- access is null. Brief AO section 2: batch AN read both layers at Beetle Bailey Slab's own coordinate (47.81692,-121.57748) on 2026-12-09 (WA State Parks boundary: 'Forks of the Sky, State Park Prop
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_tiny_dancer' and access is null;

-- gear is null. MP states 10 to 12 quickdraws, plus one optional finger-size piece (yellow Metolius or .4 BD) for the last ~15 ft below the anchor. Short items, no rope.
update routes set gear = array['10-12 quickdraws','optional finger-size cam (yellow Metolius or 0.4 BD)']::text[] where id = 'wa_beetle_bailey_slab_tiny_dancer' and gear is null;

-- access is null. Brief AO section 2: batch AN read both layers at Beetle Bailey Slab's own coordinate (47.81692,-121.57748) on 2026-12-09 (WA State Parks boundary: 'Forks of the Sky, State Park Prop
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_argentinosaurus' and access is null;

-- gear is null. MP states about 15 quickdraws plus anchor gear. Short items, no rope.
update routes set gear = array['15 quickdraws']::text[] where id = 'wa_beetle_bailey_slab_argentinosaurus' and gear is null;

-- access is null. Brief AO section 2: batch AN read both layers at Beetle Bailey Slab's own coordinate (47.81692,-121.57748) on 2026-12-09 (WA State Parks boundary: 'Forks of the Sky, State Park Prop
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_the_anthropocene' and access is null;

-- gear is null. MP states 9 quickdraws plus anchor setup. Short items, no rope.
update routes set gear = array['9 quickdraws']::text[] where id = 'wa_beetle_bailey_slab_the_anthropocene' and gear is null;

-- access is null. Brief AO section 2: batch AN read both layers at Beetle Bailey Slab's own coordinate (47.81692,-121.57748) on 2026-12-09 (WA State Parks boundary: 'Forks of the Sky, State Park Prop
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_mosasaurus' and access is null;

commit;
