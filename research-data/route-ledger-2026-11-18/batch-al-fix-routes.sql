-- Research batch fixes (2026-11-18): enrich:apply cannot write — routes. Old value in every WHERE.
begin;

-- Brief AH-AL: fills a null access with the owner-approved Forks of the Sky object, copied field for field from the live wa_godzilla row. Re-read 2026-12-02: the State Parks boundary layer returns Fo
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_dwarf_tossing_to_narrow_arrow_dwarf_tossing_to_narrow_arrow' and access is null;

-- The Index guide's own entry 'Snow White / Dwarf Tossing' (the free line this row holds) rates it 3 stars; stored null.
update routes set guide_stars = 3 where id = 'wa_dwarf_tossing_to_narrow_arrow_dwarf_tossing_to_narrow_arrow' and guide_stars is null;

-- Brief AH-AL: fills a null access with the owner-approved Forks of the Sky object, copied field for field from the live wa_godzilla row. Re-read 2026-12-02: the State Parks boundary layer returns Fo
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_dwarf_tossing_to_narrow_arrow_nobody_tosses_a_dwarf' and access is null;

-- The Index guide's own entry rates Nobody Tosses a Dwarf 3 stars; stored null.
update routes set guide_stars = 3 where id = 'wa_dwarf_tossing_to_narrow_arrow_nobody_tosses_a_dwarf' and guide_stars is null;

-- gear is empty. MP protection: the last ~30 ft is a flared crack taking a few finger-size pieces, small wires at the finish, long runners around the roof traverse. Single source; otherwise mostly bo
update routes set gear = array['a few finger-size pieces','small wires','long slings']::text[] where id = 'wa_dwarf_tossing_to_narrow_arrow_nobody_tosses_a_dwarf' and gear is null;

-- Brief AH-AL: replaces the LEGACY object (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, a Mount Rainier NP fee line and an unrelated peaks note) with the owner-approved Forks of the 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_iron_horse_p2' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- Brief AH-AL: fills a null access with the owner-approved Forks of the Sky object, copied field for field from the live wa_godzilla row. Re-read 2026-12-02: the State Parks boundary layer returns Fo
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_dwarf_tossing_to_narrow_arrow_powerhorse' and access is null;

-- The Index guide's own entry rates Powerhorse 4 stars; stored null.
update routes set guide_stars = 4 where id = 'wa_dwarf_tossing_to_narrow_arrow_powerhorse' and guide_stars is null;

-- Brief AH-AL: replaces the LEGACY object (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, a Mount Rainier NP fee line and an unrelated peaks note) with the owner-approved Forks of the 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_amandla' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- The Index guide's own entry rates Amandla 4 stars; stored null.
update routes set guide_stars = 4 where id = 'wa_amandla' and guide_stars is null;

-- Brief AH-AL: replaces the LEGACY object (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, a Mount Rainier NP fee line and an unrelated peaks note) with the owner-approved Forks of the 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_journey_to_pitar' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- bolts empty. MP states 4 bolts (the first is the first bolt of TPMV's last pitch, then three more). Single source.
update routes set bolts = 4 where id = 'wa_journey_to_pitar' and bolts is null;

-- anchor empty. MP: chains at the top (it finishes on the upper part of Japanese Gardens P4). House spelling.
update routes set anchor = $q$Chain anchor$q$ where id = 'wa_journey_to_pitar' and anchor is null;

-- gear empty. MP: small and finger-size gear for the top section, besides the 4 bolts. Single source.
update routes set gear = array['small to finger-size gear']::text[] where id = 'wa_journey_to_pitar' and gear is null;

-- Brief AH-AL: replaces the LEGACY object (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, a Mount Rainier NP fee line and an unrelated peaks note) with the owner-approved Forks of the 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_ten_percent_direct_en_passant' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- Brief AH-AL: replaces the LEGACY object (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, a Mount Rainier NP fee line and an unrelated peaks note) with the owner-approved Forks of the 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tpmv_10_meteorological_vinculation' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- The Index guide's own entry rates it 4 stars (climb page and Lower Town Wall list agree); stored null.
update routes set guide_stars = 4 where id = 'wa_tpmv_10_meteorological_vinculation' and guide_stars is null;

-- MP protection section: all anchors on the route are bolted and currently have chains. House spelling. Single source (MP states it); anchor may lock from MP alone.
update routes set anchor = $q$Chain anchor$q$ where id = 'wa_tpmv_10_meteorological_vinculation' and anchor is null;

-- Brief AH-AL: access is null; fills it with the owner-approved Forks of the Sky object, copied field for field from the live wa_godzilla row. Re-read 2026-12-02: the State Parks boundary layer retur
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_dwarf_tossing_to_narrow_arrow_tricksy_hobbitses' and access is null;

-- Brief AH-AL: replaces the LEGACY object (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, a Mount Rainier NP fee line and an unrelated peaks note) with the owner-approved Forks of the 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_batskins' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- The Index guide's own entry rates 'Bat Skins' 4 stars (climb page and Lower Town Wall list agree); stored null.
update routes set guide_stars = 4 where id = 'wa_batskins' and guide_stars is null;

-- Brief AH-AL: access is null; fills it with the owner-approved Forks of the Sky object, copied field for field from the live wa_godzilla row. Re-read 2026-12-02: the State Parks boundary layer retur
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_dwarf_tossing_to_narrow_arrow_supermodel' and access is null;

-- Brief AH-AL: access is null; fills it with the owner-approved Forks of the Sky object, copied field for field from the live wa_godzilla row. Re-read 2026-12-02: the State Parks boundary layer retur
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_dwarf_tossing_to_narrow_arrow_arachnid_arch' and access is null;

-- Brief AH-AL: replaces the LEGACY object (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, a Mount Rainier NP fee line and an unrelated peaks note) with the owner-approved Forks of the 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_stiff_kittens' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- gear is empty. Mountain Project protection: small cams and small nuts or RPs protect the crux, the upper flake takes larger gear; one bolt on the final slab. Single source (rack).
update routes set gear = array['small cams','small nuts or RPs','a few larger cams for the upper flake']::text[] where id = 'wa_stiff_kittens' and gear is null;

-- Brief AH-AL: replaces the LEGACY object (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, a Mount Rainier NP fee line and an unrelated peaks note) with the owner-approved Forks of the 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_it_s_a_dog_s_life_but_you_can_picnic_with_us' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- anchor is empty. MP: it ends at chain anchors on the ledge above Japanese Gardens P2. House spelling 'Chain anchor'. Single source (anchor).
update routes set anchor = $q$Chain anchor$q$ where id = 'wa_it_s_a_dog_s_life_but_you_can_picnic_with_us' and anchor is null;

-- Brief AH-AL: replaces the LEGACY object (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, a Mount Rainier NP fee line and an unrelated peaks note) with the owner-approved Forks of the 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tantric_bazooka' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- The Index guide's own entry rates it 3 stars (climb page and Lower Town Wall list agree); stored null.
update routes set guide_stars = 3 where id = 'wa_tantric_bazooka' and guide_stars is null;

-- gear is empty. MP protection: doubles from 0.3 to 0.5, singles from 0.75 to 3, and 3-4 draws for the bolts and fixed gear (an optional extra #3 for the Sagittarius start). Single source (rack).
update routes set gear = array['double cams 0.3 to 0.5','single cams 0.75 to 3','3-4 quickdraws']::text[] where id = 'wa_tantric_bazooka' and gear is null;

-- Brief AH-AL: replaces the LEGACY object (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, a Mount Rainier NP fee line and an unrelated peaks note) with the owner-approved Forks of the 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_narrow_arrow_and_further_right_quarry_quack' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- gear is empty. MP protection: double rack 0.3-3; no fixed gear. Single source (rack).
update routes set gear = array['double rack of cams 0.3 to 3']::text[] where id = 'wa_narrow_arrow_and_further_right_quarry_quack' and gear is null;

-- Brief AH-AL: replaces the LEGACY object (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, a Mount Rainier NP fee line and an unrelated peaks note) with the owner-approved Forks of the 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_open_project' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

commit;
