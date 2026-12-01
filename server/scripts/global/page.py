import re, json, sys, html, requests
UA={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36","Accept-Language":"en-US,en;q=0.9"}
def fetch(u):
    r=requests.get(u,headers=UA,timeout=40); return r.status_code, r.text
def ld(t):
    out=[]
    for m in re.finditer(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>',t,re.S):
        try: j=json.loads(m.group(1).strip())
        except Exception:
            try: j=json.loads(html.unescape(m.group(1).strip()))
            except Exception: continue
        st=[j]
        while st:
            x=st.pop()
            if isinstance(x,list): st+=x
            elif isinstance(x,dict):
                if '@graph' in x: st+=x['@graph'] if isinstance(x['@graph'],list) else [x['@graph']]
                ty=x.get('@type'); ty=ty if isinstance(ty,list) else [ty]
                if 'Product' in ty or 'ProductGroup' in ty: out.append(x)
    return out
def offer(p):
    o=p.get('offers')
    if not o and p.get('hasVariant'):
        v=p['hasVariant']; v=v[0] if isinstance(v,list) else v; o=v.get('offers')
    if isinstance(o,list): o=o[0] if o else None
    if isinstance(o,dict) and o.get('@type')=='AggregateOffer': return o.get('lowPrice') or o.get('price'), o.get('priceCurrency')
    if isinstance(o,dict): return o.get('price'), o.get('priceCurrency')
    return None,None
def text(t):
    t=re.sub(r'<(script|style)[^>]*>.*?</\1>',' ',t,flags=re.S)
    t=re.sub(r'<[^>]+>',' ',t); t=html.unescape(t); return re.sub(r'\s+',' ',t)
INCI_START=r'(Aqua|Water|Eau|Butylene Glycol|Glycerin|Centella Asiatica|Propanediol|Niacinamide|Dimethicone|Homosalate|Avobenzone|Zinc Oxide|Snail Secretion|Squalane|Oryza Sativa|Houttuynia|Camellia Sinensis|Mineral Oil|Petrolatum|Caprylic|Cyclopentasiloxane|Alcohol Denat|Saccharomyces|Isononyl|Hydrolyzed|Sodium Hyaluronate|Ascorbic|Lactic Acid|Glycolic|Mandelic|Salicylic|Azelaic|Prunus|Rosa|Avena|Paraffinum|Diisopropyl|Octocrylene|Ethylhexyl|Bis-Ethylhexyl|Titanium Dioxide|Methyl|Coco|Cetearyl|Lauryl|Polyglyceryl|Hydrogenated|Pentylene|Simmondsia|Butyrospermum)'
def inci(tx):
    best=None
    for m in re.finditer(INCI_START+r'(?:\s*\(?\w*\)?)?\s*,',tx):
        seg=tx[m.start():m.start()+4000]
        # cut at sentence-ish end
        cut=re.search(r'(\.\s+[A-Z][a-z]|\s(Please|Ingredients may|Ingredient lists|\*|Disclaimer|Product ingredients|Because|How to|Directions|Warnings)\b)',seg)
        if cut: seg=seg[:cut.start()]
        n=seg.count(',')
        if n>=6 and (best is None or n>best.count(',')): best=seg.strip(' .')
    return best
def info(u):
    s,t=fetch(u); return info_from(u,s,t)
def info_from(u,s,t):
    if s!=200 or 'Just a moment' in t[:3000]: return {'url':u,'status':s,'blocked':'Just a moment' in t[:3000]}
    ps=ld(t); p=ps[0] if ps else {}
    price,cur=offer(p) if p else (None,None)
    tx=text(t)
    name=p.get('name') or (re.search(r'<title>(.*?)</title>',t,re.S) or [None,None])[1]
    size=None
    m=re.search(r'(\d+(?:\.\d+)?\s?(?:fl\.?\s?oz|oz|ml|mL|g)\b(?:\s*/\s*\d+(?:\.\d+)?\s?(?:mL|ml|g|oz))?)',(p.get('name') or '')+' '+tx[:20000])
    if m: size=m.group(1)
    return {'url':u,'status':s,'name':html.unescape(name.strip()) if name else None,'price':price,'currency':cur,'size':size,'inci':inci(tx),'desc':(p.get('description') or '')[:400]}
if __name__=='__main__':
    for u in sys.argv[1:]: print(json.dumps(info(u),indent=1)[:1600])
