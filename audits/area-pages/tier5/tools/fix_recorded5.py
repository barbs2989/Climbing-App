import json,glob,re,sys
# rewrite pipeline-voice "N problems are recorded/listed/logged (here)" -> "It has N problems"
pat=re.compile(r"(^|[.:;]\s+)(Only\s+)?([A-Z][a-z]+)\s+((?:[\w-]+\s+){0,2}?)(routes|problems|lines|climbs|boulders)\s+(?:are|were)\s+(?:recorded|listed|logged)(?:\s+here)?\b")
def rep(m):
    only='only ' if m.group(2) else ''
    return f"{m.group(1)}It has {only}{m.group(3).lower()} {m.group(4)}{m.group(5)}"
changed=[];left=[]
for f in sorted(glob.glob(sys.argv[1]+'/batch-w*.json')):
    d=json.load(open(f));dirty=False
    for k,v in d.items():
        if k.startswith('_') or not isinstance(v,dict) or not v.get('blurb'): continue
        b=pat.sub(rep,v['blurb'])
        if b!=v['blurb']: v['blurb']=b;dirty=True;changed.append((f.split('/')[-1],k))
        if re.search(r"\b(recorded|listed|logged)\b|our catalog",b,re.I): left.append((f.split('/')[-1],k,re.findall(r"[^.]*\b(?:recorded|listed|logged)\b[^.]*",b,re.I)))
    if dirty and '--write' in sys.argv: json.dump(d,open(f,'w'),indent=2,ensure_ascii=False)
print('changed',len(changed))
for c in changed: print('C',*c)
for l in left: print('LEFT',*l)
