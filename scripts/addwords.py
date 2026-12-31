# python3 scripts/addwords.py lines.txt   Each line: English|Spanish|French. Adds what the site doesn't have yet, and never removes or changes a line that's there.
import json,re
import os,sys
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','src','app','words','')
L=[l.split('|') for l in open(sys.argv[1]).read().split('\n') if l.strip()]
for n,f in ((1,'es.ts'),(2,'fr.ts')):
    s=open(R+f).read();have={json.loads(m) for m in re.findall(r'^  ("(?:[^"\\]|\\.)*"):',s,re.M)}
    new=[]
    for p in L:
        if len(p)==3 and p[0] not in have: have.add(p[0]);new.append('  %s: %s,'%(json.dumps(p[0],ensure_ascii=False),json.dumps(p[n],ensure_ascii=False)))
    i=s.rindex('\n}');s=s[:i]+'\n'+'\n'.join(new)+s[i:] if new else s;open(R+f,'w').write(s);print(f,len(new));print('\n'.join(x[:70] for x in new))
