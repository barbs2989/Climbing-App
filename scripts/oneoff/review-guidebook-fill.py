#!/usr/bin/env python3
"""Review the 2026-12-17 guidebook fill (mountain routes, every blank field the books state).

Agents read OCR guidebook paragraphs (input/batch-NNN.json, kept OUT of the repo: book text) and proposed fills
(results/batch-NNN.json). This keeps only what the CITED paragraph supports, and writes:
  OUT/fixes.json      [{id, field, from: null, to, why}]  -> scripts/oneoff/apply-guidebook-fixes.mjs (compare-and-set)
  OUT/waypoints.json  [{id, trailhead, waypoints, unresolved}] -> scripts/oneoff/apply-trip-profile-new-waypoints.mjs
  OUT/dropped.json    every refusal, with its reason

  python3 scripts/oneoff/review-guidebook-fill.py ARCHIVE_DIR OUT_DIR [SNAPSHOT_PKL]

Checks, each a refusal:
  - a field must be one the route had BLANK in the input, and the snapshot (if given) must still show it blank;
  - every source must be a paragraph (book + page) the place was given; at least one;
  - a number (high_point_ft, gain_ft, pitches, length_m as m or ft, a waypoint's distMi / elev) must appear in a cited
    paragraph (a distance may also be half a stated figure or a sum of stated ones), and not right after
    about / approximately / roughly / nearly / some / ~;
  - a mileage or a gain resting only on books older than 1995 is refused (trails get rerouted);
  - prose may not share a 6-word run with any paragraph of its place, name a book, author or guide, or carry
    access facts (permit, gate, fee, closure, parking rules);
  - shapes: aspect one of 8 points; season a month window whose months the cited paragraph spells out; hazards a list of strings; approach/descent <= 600 chars;
    overview 2+ sentences and not a template;
  - approach is not filled on a route that holds approach_variants (one approach section).
"""
import json, os, re, sys, glob, pickle, collections

ARCH, OUT = sys.argv[1], sys.argv[2]
SNAP = sys.argv[3] if len(sys.argv) > 3 else None
HEIGHTS = sys.argv[4] if len(sys.argv) > 4 else None  # (area elevation_ft by id, stored route high_point_ft set by area id)
os.makedirs(OUT, exist_ok=True)
rows = pickle.load(open(SNAP, 'rb'))[0] if SNAP else {}

NUMFIELDS = {'high_point_ft', 'gain_ft', 'pitches', 'length_m', 'loss_ft', 'max_angle'}
PROSE = {'overview', 'approach', 'descent_text', 'best_season', 'crux', 'face', 'rappels'}
ROCKS = {'monzogranite','granodiorite','quartz monzonite','monzonite','tonalite','quartz diorite','diorite','syenite','pegmatite','gabbro','granite','quartzite','conglomerate','breccia','arkose','greywacke','quartz-cemented sandstone','sandstone','dolomite','travertine','chert','limestone','shale','mudstone','siltstone','argillite','welded tuff','tuff','rhyolite','dacite','latite','trachyte','andesite','phonolite','felsite','basalt','diabase','volcanic rock','marble','gneiss','schist','phyllite','slate','amphibolite','hornfels','greenstone','metamorphic rock'}
OBJ_HAZ = {'Rockfall': 'rockfall', 'Avalanche': 'avalanche', 'Crevasse': 'crevasse', 'Serac': 'serac', 'Cornice': 'cornice'}
ROPE_ITEM = re.compile(r'rope|harness|belay|rappel|rack|\bcams?\b|\bnuts?\b|piton|sling|carabiner|quickdraw|prusik', re.I)
ROPES_PLURAL = re.compile(r'\b(two|2|double|twin|both|pair of|second)\b[^.;]{0,25}\bropes?\b|\bropes\b|\b(60|70|80)[- ]?(m|meter|metre)\b[^.;]{0,20}\b(two|double|twice)\b', re.I)
ASPECTS = {'N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'}
MON = r'(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)'
SEASON = re.compile(r'^(early |mid-|late )?' + MON + r'(-(early |mid-|late )?' + MON + r')?$', re.I)
NAMES = re.compile(r'\b(guide ?book|guide\b|beckey|roper|secor|ortenburger|jackson|nelson|smoot|kelsey|dawson|roach|'
                   r'garratt|bonney|selters|steck|the book|according to|described as|reports? that)', re.I)
ACCESS = re.compile(r'\b(permit|fee|gate[ds]?|closed|closure|parking pass|northwest forest pass|reservation|quota)\b', re.I)
HEDGE = re.compile(r'(about|approximately|approx\.?|roughly|nearly|almost|some|around|perhaps|~|over|under|more than|less than)\s*$', re.I)
TEMPLATE = re.compile(r'^(a|an) (\d|5\.|class|grade|ii|iii|iv)', re.I)

def norm(s): return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]', ' ', str(s).lower().replace('- ', ''))).strip()
def toks(s): return norm(s).split()
def ptoks(s):
    """Tokens with NAMES and numbers masked: a capitalised word not opening a sentence, or a digit, becomes '#'.
    A 5-word run that is mostly names ("between Mount Lyell and Mount") is the place, not copied wording."""
    out = []
    for i, w in enumerate(re.findall(r"[A-Za-z0-9']+|[.!?;:]", str(s).replace('- ', ''))):
        if w in '.!?;:': out.append('.'); continue
        prev = out[-1] if out else '.'
        out.append('#' if (w[0].isdigit() or (w[0].isupper() and prev != '.')) else w.lower())
    return [w for w in out if w != '.']
def shingles(s, n=6):
    t = ptoks(s)
    return {' '.join(t[i:i + n]) for i in range(len(t) - n + 1) if t[i:i + n].count('#') < 2}

def numbers_in(text):
    """(value, hedged) for every number in a paragraph, OCR commas and hyphen-splits tolerated."""
    out = []
    t = text.replace('\u2014', ' ').replace('\u2013', '-')
    for m in re.finditer(r'(?<![\w.])(\d{1,2},\d{3}|\d+(?:\.\d+)?)(?![\d,])', t):
        v = float(m.group(1).replace(',', ''))
        out.append((v, bool(HEDGE.search(t[max(0, m.start() - 16):m.start()]))))
    # "one-half mile", "a mile", "two miles" -> the common spelled forms
    words = {'one-half': .5, 'half a': .5, 'a half': .5, 'one': 1, 'a': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5,
             'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10}
    for w, v in words.items():
        for m in re.finditer(r'\b' + w + r' (mile|miles)\b', t, re.I):
            out.append((v, bool(HEDGE.search(t[max(0, m.start() - 16):m.start()]))))
    return out

def stated(val, texts, kind):
    """Is val stated (unhedged) in texts? kind: 'int' | 'm' (metres, stated in m or ft) | 'mi' (miles)."""
    nums = [v for t in texts for v, h in numbers_in(t) if not h]
    hedged = [v for t in texts for v, h in numbers_in(t) if h]
    if kind == 'm':
        ok = any(abs(v - val) < 1 or abs(v / 3.2808 - val) <= 1.5 for v in nums)
        return ok
    if kind == 'mi':
        if any(abs(v - val) < 0.051 for v in nums) or any(abs(v / 2 - val) < 0.051 for v in nums) \
           or any(abs(v * 0.6214 - val) < 0.06 for v in nums):
            return True
        small = [v for v in nums if 0 < v <= 30]
        for a in small:  # a sum of two stated legs
            for b in small:
                if abs(a + b - val) < 0.051: return True
        return False
    return any(abs(v - val) < 0.5 for v in nums) and not (val in hedged and val not in nums)

route_area, book_year, route_pin = {}, {}, {}
src_re = re.compile(r'archive\.org/details/([^/]+)/page/n?(\d+)')
kept_f, kept_w, dropped = [], [], []
stat = collections.Counter()
for f in sorted(glob.glob(os.path.join(ARCH, 'results', 'batch-*.json'))):
    inp = json.load(open(os.path.join(ARCH, 'input', os.path.basename(f))))
    try: res = json.load(open(f))
    except Exception as e: print('UNREADABLE', f, e); continue
    route_place, place_paras, blank, books, pname = {}, {}, {}, {}, {}
    book_year.update({})
    for p in inp:
        paras = {}
        for x in p['paragraphs']: paras.setdefault((x['book'], int(x['page'])), []).append(x['text'])
        for b in p['books']: books[b['id']] = b.get('year') or 0; book_year[b['id']] = b.get('year') or 0
        sh = set()
        for ts in paras.values():
            for t in ts: sh |= shingles(t)
        for r in p['routes']:
            route_place[r['id']] = (paras, sh); blank[r['id']] = set(r['blank']); route_area[r['id']] = p['area_id']
            route_pin[r['id']] = next((w.get('elev') for w in r.get('waypoints') or [] if w.get('type') == 'Summit' and w.get('elev')), None)
            pname[r['id']] = [n for n in (norm(re.sub(r'\(.*?\)', '', p['where'].split(' > ')[-1])), norm(r['name'])) if len(n) >= 5]
    for e in res:
        rid = e.get('id')
        if rid not in route_place: stat['unknown id'] += 1; continue
        paras, sh = route_place[rid]
        def cited(srcs):
            out = []
            for s in srcs or []:
                m = src_re.search(str(s))
                if m and (m.group(1), int(m.group(2))) in paras: out.append((m.group(1), int(m.group(2))))
            return out
        def drop(field, why, v=None):
            dropped.append({'id': rid, 'field': field, 'why': why, 'to': v}); stat['drop ' + why.split(':')[0]] += 1
        for field, fill in (e.get('fills') or {}).items():
            v = fill.get('to') if isinstance(fill, dict) else None
            if v in (None, '', []): continue
            if field not in blank[rid]: drop(field, 'not blank in input', v); continue
            row = rows.get(rid)
            if row is not None and row.get(field) not in (None, '', [], {}): drop(field, 'snapshot not blank', v); continue
            cs = cited(fill.get('sources'))
            if not cs: drop(field, 'no source among the place paragraphs', v); continue
            texts = [t for c in cs for t in paras[c]]
            if field in ('season', 'best_season', 'aspect', 'high_point_ft') and not any(
                    n in ' ' + norm(t).replace('mt ', 'mount ') + ' ' for n in pname[rid] for t in texts):
                drop(field, 'cited paragraph does not name the place or route', v); continue
            if field == 'season':
                full = {'jan': 'january', 'feb': 'february', 'mar': 'march', 'apr': 'april', 'may': 'may', 'jun': 'june',
                        'jul': 'july', 'aug': 'august', 'sep': 'september', 'oct': 'october', 'nov': 'november', 'dec': 'december'}
                low = ' '.join(texts).lower()
                if not all(full[m.lower()] in low for m in re.findall(MON, str(v), re.I)):
                    drop(field, 'season months not stated in the cited paragraph', v); continue
            if field in NUMFIELDS:
                if not isinstance(v, (int, float)) or v <= 0: drop(field, 'not a number', v); continue
                v = int(round(v))
                if field == 'length_m': ok = stated(v, texts, 'm')
                else: ok = stated(v, texts, 'int')
                if field == 'high_point_ft' and not (1000 <= v <= 23000): ok = False
                if field == 'pitches' and not (1 <= v <= 60): ok = False
                if field == 'loss_ft' and not (50 <= v <= 20000): ok = False
                if field == 'max_angle' and not (10 <= v <= 90): ok = False
                if field == 'high_point_ft' and route_pin.get(rid) and abs(route_pin[rid] - v) > 25:
                    drop(field, 'height disagrees with the route\'s own summit pin', v); continue
                if not ok: drop(field, 'number not stated in the cited paragraph', v); continue
                if field in ('gain_ft', 'loss_ft') and all(0 < books.get(c[0], 0) < 1995 for c in cs):
                    drop(field, 'gain only from a pre-1995 book', v); continue
            elif field == 'aspect':
                if v not in ASPECTS: drop(field, 'aspect shape', v); continue
            elif field == 'season':
                if not SEASON.match(str(v).strip()): drop(field, 'season shape', v); continue
            elif field == 'hazards':
                if not (isinstance(v, list) and all(isinstance(x, str) and 8 <= len(x) <= 240 for x in v)): drop(field, 'hazards shape', v); continue
            if field == 'commitment':
                if v not in ('I', 'II', 'III', 'IV', 'V', 'VI'): drop(field, 'commitment shape', v); continue
                if not re.search(r'\bgrade\s+' + v + r'\b', ' '.join(texts), re.I) or not any(n in ' ' + norm(t).replace('mt ', 'mount ') + ' ' for n in pname[rid] for t in texts): drop(field, 'commitment not stated for the route', v); continue
            if field == 'rock':
                if not isinstance(v, str) or v.strip().lower() not in ROCKS: drop(field, 'rock not in the app list', v); continue
                v = v.strip().lower()
                if not re.search(r'\b' + re.escape(v) + r'\b', ' '.join(texts).lower()) or not any(n in ' ' + norm(t).replace('mt ', 'mount ') + ' ' for n in pname[rid] for t in texts): drop(field, 'rock not stated for the place', v); continue
            if field == 'obj_haz':
                if not (isinstance(v, list) and v and all(x in OBJ_HAZ for x in v)): drop(field, 'obj_haz shape', v); continue
                low = ' '.join(texts).lower()
                if not all(OBJ_HAZ[x] in low for x in v): drop(field, 'obj_haz not stated', v); continue
            if field == 'what_to_bring':
                if not (isinstance(v, list) and 1 <= len(v) <= 10 and all(isinstance(x, str) and 3 <= len(x) <= 40 for x in v)): drop(field, 'what_to_bring shape', v); continue
                g = str((row or {}).get('grade') or '').lower(); dsc = (row or {}).get('discipline')
                walkup = dsc in ('scrambling', 'mountaineering') and not re.search(r'5\.\d', g) or re.search(r'class\s*[123]\b|^\s*[123]rd|^\s*4th', g)
                if walkup and any(ROPE_ITEM.search(x) for x in v): drop(field, 'rope gear on a walk-up', v); continue
                low = ' '.join(texts).lower()
                if not all(any(w in low for w in re.findall(r'[a-z]{4,}', x.lower())[:2]) for x in v): drop(field, 'gear item not stated', v); continue
                if any(shingles(x, 4) & sh for x in v): drop(field, 'copied: gear list', v); continue
            if field == 'rappels':
                if (row or {}).get('discipline') in ('scrambling',) or not isinstance(v, str): drop(field, 'rappels not asked here', v); continue
                if ROPES_PLURAL.search(v): drop(field, 'rappel text needs more than one rope', v); continue
                if len(v) > 300 or re.search(r'\d+\s*(rappels|raps)\b', v, re.I): drop(field, 'rappels too long or counts raps', v); continue
            if field in ('crux', 'face') and (not isinstance(v, str) or len(v) > (140 if field == 'crux' else 40)): drop(field, field + ' shape', v); continue
            if field in ('face', 'crux', 'rappels') and not any(n in ' ' + norm(t).replace('mt ', 'mount ') + ' ' for n in pname[rid] for t in texts): drop(field, 'cited paragraph does not name the place or route', v); continue
            if field in PROSE or field == 'hazards':
                prose = ' '.join(v) if isinstance(v, list) else str(v)
                if shingles(prose) & sh: drop(field, 'copied: a 6-word run from the book', v); continue
                if NAMES.search(prose): drop(field, 'names a source', v); continue
                if ACCESS.search(prose) and field in ('approach', 'overview', 'best_season'): drop(field, 'access fact', v); continue
                if field in ('approach', 'descent_text') and len(prose) > 600: drop(field, 'too long', v); continue
                if field == 'overview' and (TEMPLATE.search(prose) or prose.count('.') < 2): drop(field, 'overview template/short', v); continue
                if field == 'approach' and row is not None and row.get('approach_variants'): drop(field, 'route has approach_variants', v); continue
            kept_f.append({'id': rid, 'field': field, 'from': None, 'to': v,
                           'why': 'guidebook: ' + ', '.join('https://archive.org/details/%s/page/n%d' % c for c in cs)})
            stat['kept ' + field] += 1
        # waypoints
        wps = e.get('waypoints') or []
        if wps and 'waypoints' in blank[rid]:
            good, bad = [], []
            for w in wps:
                w = dict(w)
                if w.get('type') == 'Trailhead':
                    w['distMi'] = 0
                    if w.get('elev') is not None:
                        cs = cited(w.get('sources'))
                        if not cs or not stated(w['elev'], [t for c in cs for t in paras[c]], 'int'): w['elev'] = None
                    w['sources'] = ['https://archive.org/details/%s/page/n%d' % c for c in cited(w.get('sources'))] or w.get('sources')
                    good.append(w); continue
                cs = cited(w.get('sources'))
                if not cs: bad.append((w, 'no source')); continue
                texts = [t for c in cs for t in paras[c]]
                d = w.get('distMi')
                if not isinstance(d, (int, float)) or not stated(float(d), texts, 'mi'): bad.append((w, 'distance not stated')); continue
                if all(books.get(c[0], 0) and books[c[0]] < 1995 for c in cs): bad.append((w, 'mileage only from a pre-1995 book')); continue
                if w.get('elev') is not None and not stated(w['elev'], texts, 'int'): w['elev'] = None
                w['sources'] = ['https://archive.org/details/%s/page/n%d' % c for c in cs]
                good.append(w)
            for w, why in bad: dropped.append({'id': rid, 'field': 'waypoint', 'why': why, 'to': w}); stat['drop wp ' + why] += 1
            if any(w.get('type') not in ('Trailhead', 'Junction') for w in good) and any(w.get('type') == 'Trailhead' for w in good):
                kept_w.append({'id': rid, 'trailhead': e.get('trailhead'), 'waypoints': good, 'unresolved': e.get('unresolved')})
                stat['kept waypoint lists'] += 1

# HIGH POINT: one place, one height. Keep a filled high_point_ft only when every figure for the place agrees within
# 1% (10 ft against a STORED figure): the area's stored height, its other routes' stored high_point_ft, and the other fills; a height resting only
# on books older than 1995 needs one of those to confirm it (older surveys). A route that tops out below the summit
# (Cassin Ridge at Kahiltna Horn, 20,100 ft) disagrees with the summit and is dropped, as the app's high point is the top.
el, sib = pickle.load(open(HEIGHTS, 'rb')) if HEIGHTS else ({}, {})
hp = collections.defaultdict(list)
for x in kept_f:
    if x['field'] == 'high_point_ft': hp[route_area[x['id']]].append(x)
for aid, xs in hp.items():
    known = [v for v in ((el.get(aid) or (None,))[0],) if v] + sorted(sib.get(aid, ()))
    vals = [x['to'] for x in xs] + known
    # fills among themselves may differ by 1% (an older survey); a STORED height must be matched within 10 ft, or
    # the page shows two heights for one summit (Sherpa Peak: 8,605 filled beside 8,630 stored)
    agree = max(vals) <= min(vals) * 1.01 and all(abs(k - x['to']) <= 10 for k in known for x in xs)
    for x in xs:
        old = all(0 < book_year.get(b, 0) < 1995 for b in re.findall(r'details/([^/]+)/', x['why']))
        confirmed = any(abs(k - x['to']) <= x['to'] * 0.01 for k in known) or len({y['to'] for y in xs}) == 1 and len({b for y in xs for b in re.findall(r'details/([^/]+)/', y['why'])}) > 1
        if not agree or (old and not confirmed):
            x['_drop'] = 'height disagrees at the place' if not agree else 'height only from a pre-1995 book, unconfirmed'
for x in [x for x in kept_f if x.get('_drop')]:
    dropped.append({'id': x['id'], 'field': 'high_point_ft', 'why': x['_drop'], 'to': x['to']}); stat['drop ' + x['_drop']] += 1; stat['kept high_point_ft'] -= 1
kept_f = [x for x in kept_f if not x.get('_drop')]

json.dump(kept_f, open(os.path.join(OUT, 'fixes.json'), 'w'), indent=1)
json.dump(kept_w, open(os.path.join(OUT, 'waypoints.json'), 'w'), indent=1)
json.dump(dropped, open(os.path.join(OUT, 'dropped.json'), 'w'), indent=1)
for k, v in sorted(stat.items()): print(f'{v:6d}  {k}')
print('routes with a kept fill:', len({x["id"] for x in kept_f} | {x["id"] for x in kept_w}))
