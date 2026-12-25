#!/bin/bash
# show.sh wNNNN: check one batch and print its text.
T="$(cd "$(dirname "$0")/.." && pwd)"
python3 "$T/tools/check_t5b.py" /Users/nathanbarber/.claude/jobs/36bcf8eb/tmp/in7 "$1"
python3 -I -c "import json,glob,sys; d=json.load(open(glob.glob('$T/batch-$1-*.json')[0])); [print(k,'|',v.get('blurb'),{a:b for a,b in v.items() if a not in('blurb','_expect','review')} or '','\n') for k,v in d.items() if not k.startswith('_')]; print(d.get('_skipped'))"
