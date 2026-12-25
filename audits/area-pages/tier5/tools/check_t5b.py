#!/usr/bin/env python3
# check_t5b.py <inputdir> wNNNN...: coverage, names, source count, banned phrases, rock clash.
import json, sys, re, glob, os
here = os.path.dirname(os.path.abspath(__file__)); d = os.path.dirname(here); inp = sys.argv[1]
BAD = re.compile(r"\b(permits?|fees?|closures?|closed|registration|register|private property|private land|landowners?|trespass\w*|parking pass|our catalog\w*|the sources?|(?:is|are) (?:recorded|listed|logged)|according to|mountain ?project|guidebook)\b", re.I)
ROCK = re.compile(r"\b(granite|sandstone|limestone|basalt|quartzite|gneiss|schist|dolomite|rhyolite|andesite|dacite|conglomerate|gritstone|diorite|gabbro|welded tuff|tuff|slate|marble|monzonite|granodiorite|porphyry)\b", re.I)
total = 0
for g in sys.argv[2:]:
    src = {a["id"]: a for a in json.load(open(f"{inp}/in-{g}.json"))}
    fs = glob.glob(f"{d}/batch-{g}-*.json")
    if len(fs) != 1: print(g, "batch files:", len(fs)); total += 1; continue
    b = json.load(open(fs[0])); skipped = b.get("_skipped", {})
    ids = [k for k in b if not k.startswith("_")]
    for i in set(src) - set(ids) - set(skipped): print(g, i, "neither written nor skipped"); total += 1
    for i in ids:
        e = b[i]; a = src.get(i); out = []
        if not a: out.append("id not in input")
        else:
            x = e.get("_expect", {})
            if x.get("name") != a["name"] or (x.get("region") or None) not in (a["region"], None): out.append("_expect mismatch")
            text = " ".join(str(e.get(k, "")) for k in ("blurb", "approach", "parking_note"))
            m = BAD.search(text)
            if m: out.append("phrase: " + m.group(0))
            have = (a.get("rock") or "").lower()
            for r in {r.lower() for r in ROCK.findall(text)}:
                if r not in have and r not in a["name"].lower(): out.append(f"rock: says {r}, stored {have or 'none'}")
        u = {re.sub(r"^https?://(www\.)?", "", s).rstrip("/") for s in e.get("review", {}).get("sources", [])}
        if len(u) < 2: out.append("fewer than 2 sources")
        for o in out: print(g, i, o); total += 1
    print(g, "written", len(ids), "skipped", len(skipped))
print("findings", total)
