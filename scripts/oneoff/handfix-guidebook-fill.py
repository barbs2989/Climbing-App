#!/usr/bin/env python3
"""Hand review of the 2026-12-17 guidebook fill, after review-guidebook-fill.py. Edits OUT/fixes.json and
OUT/waypoints.json in place.   python3 scripts/oneoff/handfix-guidebook-fill.py OUT_DIR
Each entry was read against its agent note and the cited paragraph."""
import json, os, sys, re
OUT = sys.argv[1]
# (id or regex, field): why refused
DROP = {
    # a height given only as a contour ("11,200 ft+") or beside a second, different figure for the same summit
    (r'ca_(over_the_hill|watchtower_ne_face|watchtower_north_face|where_there_is_a_wall_there_is_a_wa.*|where_there_is_a_will_there_is_a_wa.*)$', 'high_point_ft'): 'contour height (11,200 ft+)',
    (r'ca_(incredible_hulk_.*|solar_flare|sun_burn_aka_solar_burn|tradewinds_2)$', 'high_point_ft'): 'three different heights for the Hulk',
    (r'ca_(blacksmith_peak_southwest_chimney|north_arete_5|the_forge)$', 'high_point_ft'): 'two heights (11,760 / 11,680+)',
    (r'ca_north_buttress_aka_the_dragrace_aka.*$', 'high_point_ft'): 'two heights (12,080 / 12,160+)',
    # not the summit
    (r'ca_bastille_buttress_beckey_route$', 'high_point_ft'): 'top of the buttress, not the summit',
    (r'ak_cassin_ridge$', 'high_point_ft'): 'Kahiltna Horn, not the summit (20,310)',
    # guesses
    (r'wa_little_annapurna_northeast_face$', 'aspect'): 'read off the route name',
    (r'ca_florence_peak_standard_route$', 'overview'): 'assumed which line is standard',
    (r'ca_sw_ridge_direct$', 'approach'): 'the book describes the plain SW ridge, not the direct',
    (r'co_quicksilver.*$', 'aspect'): 'no paragraph about this route',
    (r'ca_west_pillar_left_side$', 'descent_text'): 'attached by a lake name at the top of a page',
}
# A point is dropped on EVERY route when sources disagree about it (round 2's cross-route list, and new ones here);
# a list left with only its Trailhead is dropped.
DROP_POINT = re.compile(r'\b(black lake|big sandy lake|jackass pass|amphitheater lake|sam mack meadow|crater lake|crystal lake|'
                        r'shadow lake|ypsilon lake|the loch|red pond)\b', re.I)  # Ypsilon: 5 mi here, 4.5 stored on Y Couloir; The Loch: 2.7 here, 3.0 stored (round 4); Red Pond: 4.5 here, 2.4 stored
DROP_WP = {'ca_lassen_peak_trail': 'book 2.25 mi; the NPS states 2.5 mi for the current trail'}
fx = json.load(open(os.path.join(OUT, 'fixes.json')))
keep, n = [], 0
for x in fx:
    hit = next((w for (rx, f), w in DROP.items() if f == x['field'] and re.match(rx, x['id'])), None)
    if hit: n += 1; continue
    keep.append(x)
json.dump(keep, open(os.path.join(OUT, 'fixes.json'), 'w'), indent=1)
wp = json.load(open(os.path.join(OUT, 'waypoints.json')))
wk = []
for x in wp:
    if x['id'] in DROP_WP: continue
    x['waypoints'] = [w for w in x['waypoints'] if not DROP_POINT.search(str(w.get('name') or ''))]
    if any(w.get('type') not in ('Trailhead', 'Junction') for w in x['waypoints']): wk.append(x)
json.dump(wk, open(os.path.join(OUT, 'waypoints.json'), 'w'), indent=1)
print('fills dropped', n, 'kept', len(keep), '| waypoint lists dropped', len(wp) - len(wk), 'kept', len(wk))
