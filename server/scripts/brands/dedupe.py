import json, re, collections, os
rows=json.load(open('cand.json'))
SIZE=re.compile(r'(\d+(?:\.\d+)?)\s?(ml|g|gm|gms|grams|l)\b', re.I)
def norm(t):
    t=t.lower(); t=re.sub(r'\(.*?\)|\[.*?\]','',t); t=t.split('|')[0]
    t=SIZE.sub('',t); t=re.sub(r'\b(new|limited edition|launch|bestseller|pack|with|and|&|for|the)\b',' ',t)
    t=re.sub(r'[^a-z0-9%+ ]+',' ',t); return re.sub(r'\s+',' ',t).strip()
def img_key(u): return os.path.basename(u.split('?')[0]).lower() if u else None
keep=[]
for r in rows:
    if re.search(r'free|freebie|pocket|tester|sample', r['title']+' '+r['handle'], re.I): continue
    vs=[v for v in r['variants'] if float(v['price'] or 0)>1]
    if not vs: continue
    r['variants']=vs; keep.append(r)
# union-find over (brand,norm) and (brand,image)
parent=list(range(len(keep)))
def f(i):
    while parent[i]!=i: parent[i]=parent[parent[i]]; i=parent[i]
    return i
idx=collections.defaultdict(list)
for i,r in enumerate(keep):
    idx[(r['brand'],'n',norm(r['title']))].append(i)
    if img_key(r['image']): idx[(r['brand'],'i',img_key(r['image']))].append(i)
for g in idx.values():
    for j in g[1:]: parent[f(j)]=f(g[0])
groups=collections.defaultdict(list)
for i in range(len(keep)): groups[f(i)].append(keep[i])
out=[]
for g in groups.values():
    # representative: most variants, available, shortest handle
    g.sort(key=lambda r:(-any(v['available'] for v in r['variants']), len(r['handle'])))
    r=g[0]; v=next((v for v in r['variants'] if v['available']), r['variants'][0])
    price=float(v['price']); cmp_=float(v['compare'] or 0); mrp=max(price,cmp_)
    m=SIZE.search(v['title']) or SIZE.search(r['title'])
    size=(m.group(1)+' '+('g' if m.group(2).lower() in ('g','gm','gms','grams') else m.group(2).lower())) if m else None
    out.append({'brand':r['brand'],'name':re.sub(r'\s*[\|\-–]\s*\d+(\.\d+)?\s?(ml|g|gm|gms)\b.*$','',r['title'],flags=re.I).strip(),'title':r['title'],'category':r['cat'],
      'size':size,'mrp':mrp,'price':price,'url':f"https://{r['site']}/products/{r['handle']}",'handle':r['handle'],'site':r['site'],'key':r['key'],
      'available':any(v['available'] for v in r['variants']),'image':r['image'],'dupes':len(g),'body':r['body'],'inci_body':r.get('inci_body')})
out.sort(key=lambda x:(x['brand'],x['category'],x['name']))
json.dump(out,open('products_raw.json','w'),indent=0)
print(len(out)); print(collections.Counter(x['brand'] for x in out)); print(collections.Counter(x['category'] for x in out))
print('unavailable', sum(not x['available'] for x in out))
