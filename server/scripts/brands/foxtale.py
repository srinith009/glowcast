import json, re, subprocess, html, time
ps=json.load(open('products_raw.json'))
def extract(h):
    t=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',re.sub(r'<(script|style)[^>]*>.*?</\1>',' ',h,flags=re.S|re.I))))
    best=None
    for m in re.finditer(r'(?:full ingredients? list|ingredients? list|full ingredients?|ingredients?)\s*[:\-–]?\s*((?:[^,;:]{2,90},\s*){5,}[^,;:<]{2,90})', t, re.I):
        s=m.group(1).strip()
        if re.search(r'aqua|water|glycerin|butylene|propanediol|phenoxyethanol|dimethicone|ethylhexyl|zinc oxide|titanium dioxide|cetearyl', s, re.I) and (not best or len(s)>len(best)): best=s
    if best: best=re.split(r'\s(?:How to use|Directions|Disclaimer|Key Ingredients|Benefits|Who is it for|Caution|Manufactured|Mfd|\*)', best)[0].strip(' .')
    return best
n=0
for p in ps:
    if p['key']!='foxtale' or not p['available']: continue
    h=subprocess.run(['curl','-s','-m','40','-L','-A','Mozilla/5.0',p['url']],capture_output=True).stdout.decode('utf-8','ignore')
    if 'Verifying your connection' in h[:3000]: print('challenge', p['url']); break
    i=extract(h); p['inci']=i; p['inci_source']=p['url'] if i else None
    n+=bool(i); print(('OK ' if i else '-- ')+p['name'][:60], (i or '')[:80], flush=True); time.sleep(1.5)
json.dump(ps,open('products_raw.json','w'),indent=0); print('foxtale with inci', n)
