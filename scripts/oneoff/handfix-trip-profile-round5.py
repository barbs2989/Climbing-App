# Round 5 hand review (2026-12-16): edits made to reviewed9/ after reading every kept point.
# Run once after review-trip-profile-round5.mjs; idempotent.
import json, glob, sys
D = sys.argv[1] if len(sys.argv) > 1 else 'research-data/trip-profile-2026-12-16/reviewed9'
EMPTY = {  # route id prefix -> why
 'wy_ne_face': 'Island Lake 12 vs 10.5-11.7 elsewhere; Titcomb 14 rests on one page',
 'wy_north_ridge_5': 'same', 'wy_wishbone_arete_right_side': 'same',
 'ca_kaopectate_blues': 'MP writes the 3.75 and 6 with "~"; trailhead name from a snippet',
 'ca_sawtooth_peak_sierra_standard_rou': 'saddle 2.8 (trip report) vs "a little over three"',
 'wa_chair_peak_south_ridge': 'no named start', 'wa_chair_peak_southeast_face': 'no named start',
 'ca_granite_chief_granite_chief_trail': 'trailhead unmarked/unnamed',
}
DROP_PT = {('co_', 'West Face base'): 'MP "7-mile hike" is loose', ('co_the_black_corner', 'Eldora Wall'): 'assumes the campground is at the lake'}
ELEV_NULL = {'Lamont Peak Trail trailhead', 'End of the Goat Mountain Trail on the ridge'}
seen = set(); n = 0
for f in sorted(glob.glob(D + '/*.json')):
  rows = json.load(open(f)); out = []
  for r in rows:
    if r['id'] in seen: n += 1; continue  # same route researched in two batches
    seen.add(r['id'])
    w = r.get('waypoints') or []
    why = next((v for k, v in EMPTY.items() if r['id'].startswith(k)), None)
    if why and w: r['waypoints'] = []; r['unresolved'] = 'hand review: ' + why; n += 1; out.append(r); continue
    keep = []
    for p in w:
      if any(r['id'].startswith(a) and p.get('name') == b for (a, b) in DROP_PT): n += 1; continue
      if p.get('name') in ELEV_NULL and p.get('elev') is not None: p['elev'] = None; n += 1
      if p.get('name') == 'Bishop Pass' and p.get('distMi') == 6:
        p['distMi'] = 5.5; p['note'] = 'hikingwalking.com 5.5 (hand review: the other page\'s 6 disagrees; 5.5 is the figure kept everywhere)'; n += 1
      if r['id']=='co_sunshine_peak_via_redcloud_peak' and p.get('name')=='Redcloud Peak' and p.get('type')=='Summit':
        p['type']='Junction'; n += 1  # passed on the way to Sunshine: one Summit per list
      keep.append(p)
    if len(keep) == 1 and keep[0].get('type') == 'Trailhead': keep = []
    r['waypoints'] = keep; out.append(r)
  json.dump(out, open(f, 'w'), indent=1)
print('hand fixes:', n)
