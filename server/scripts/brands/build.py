import json, re, html, collections
CAPTURED='2026-11-26'
CACHE=json.load(open('inci_cache.json'))
ps=[p for p in json.load(open('products_raw.json')) if p['available'] and not re.search(r'bab(y|ies)|kids|infant|toddler|dandruff|scalp|hair|beard|body|underarm|\blips?\b', p['name'], re.I)]
A=[ # (id, label, regex)
 ('hpr','Hydroxypinacolone Retinoate',r'granactive retinoid|hydroxypinacolone retinoate|\bhpr\b'),
 ('retinal','Retinal',r'\bretinal(?:dehyde)?\b'),
 ('retinol','Retinol',r'\bretinol\b(?! ?alternative)'),
 ('bakuchiol','Bakuchiol',r'bakuchiol'),
 ('glycolic','Glycolic Acid',r'glycolic'),
 ('lactic','Lactic Acid',r'lactic acid|\blactic\b'),
 ('mandelic','Mandelic Acid',r'mandelic'),
 ('salicylic','Salicylic Acid',r'salicylic|\bbha\b'),
 ('pha','Gluconolactone (PHA)',r'gluconolactone|lactobionic|\bpha\b'),
 ('bpo','Benzoyl Peroxide',r'benzoyl peroxide'),
 ('azelaic','Azelaic Acid',r'azelaic|azeloyl'),
 ('zinc_pca','Zinc PCA',r'zinc pca|zinc gluconate|\bzinc\b(?! ?oxide)'),
 ('niacinamide','Niacinamide',r'niacinamide|nicotinamide|vitamin b3'),
 ('vitc_derivative','Vitamin C (ethyl ascorbic acid)',r'ethyl ascorbic|3-o-ethyl'),
 ('vitc_derivative','Vitamin C (sodium ascorbyl phosphate)',r'sodium ascorbyl phosphate'),
 ('vitc_derivative','Vitamin C (ascorbyl glucoside)',r'ascorbyl glucoside'),
 ('vitc_derivative','Vitamin C (magnesium ascorbyl phosphate)',r'magnesium ascorbyl'),
 ('ascorbic','L-Ascorbic Acid',r'l-ascorbic|\bascorbic acid'),
 ('vitc_derivative','Vitamin C (form not stated)',r'vitamin c\b|vit c\b|vit\. c\b'),
 ('alpha_arbutin','Alpha Arbutin',r'arbutin'),
 ('tranexamic','Tranexamic Acid',r'tranexamic'),
 ('kojic','Kojic Acid',r'kojic'),
 ('licorice','Licorice Extract',r'licorice|liquorice|glycyrrh'),
 ('caffeine','Caffeine',r'caffeine'),
 ('peptides','Peptides',r'peptide'),
 ('ferulic','Ferulic Acid',r'ferulic'),
 ('green_tea','Green Tea Extract',r'green tea|camellia sinensis'),
 ('resveratrol','Resveratrol',r'resveratrol'),
 ('hyaluronic','Hyaluronic Acid',r'hyaluron'),
 ('urea','Urea',r'\burea\b'),
 ('panthenol','Panthenol (Vitamin B5)',r'panthenol|vitamin b5|pro-?vitamin b5|\bb5\b'),
 ('ceramides','Ceramides',r'ceramide'),
 ('squalane','Squalane',r'squalane'),
 ('shea','Shea Butter',r'\bshea\b'),
 ('centella','Centella Asiatica (Cica)',r'\bcica\b|centella|madecassoside'),
 ('oat','Oat Extract',r'colloidal oat|\boat(s|meal)?\b|avena'),
 ('tea_tree','Tea Tree Oil',r'tea tree'),
 ('tocopherol','Vitamin E',r'vitamin e\b|tocopher'),
 ('zinc_oxide','Zinc Oxide',r'zinc oxide'),
 ('titanium_dioxide','Titanium Dioxide',r'titanium dioxide'),
 ('modern_uva','Modern UVA filter (Tinosorb/Uvinul)',r'tinosorb|uvinul a|bemotrizinol|bisoctrizole|diethylamino hydroxybenzoyl|methylene bis-?benzotriazolyl|bis-ethylhexyloxyphenol'),
 ('avobenzone','Avobenzone',r'avobenzone|butyl methoxydibenzoylmethane'),
]
NEG_BEFORE=re.compile(r"(\bfree\b|\bno\b|without|unlike|instead of|than\b|\bvs\.?|versus|avoid|don't|do not|alongside|pair(ed)?\b|layer|with your|after using|before using|compatible|follow (it )?(up )?with)[^.;|]{0,35}$", re.I)
NEG_AFTER=re.compile(r'^[\s\-]{0,2}(free|-free)', re.I)
STOP=re.compile(r'\b(how to use|directions|faq|frequently asked|disclaimer|manufactured|marketed by|mfd|country of origin|best before|ingredients\s*:|full ingredient|caution|warning|storage)\b', re.I)
def clean_text(h):
    t=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' | ',re.sub(r'<(script|style)[^>]*>.*?</\1>',' ',h or '',flags=re.S|re.I))))
    m=STOP.search(t); t=t[:m.start()] if m else t
    return t[:2500]
def pct_near(text, s, e, in_name=False):
    before=text[max(0,s-26 if in_name else s-12):s]; after=text[e:e+10]
    m=re.search(r'(\d+(?:\.\d+)?)\s?%\s*(?:of\s+)?$', before) or (in_name and re.search(r'(\d+(?:\.\d+)?)\s?%\s+(?:encapsulated|pure|stabilised|stabilized|liposomal|micro|active)\s+$', before)) or re.search(r'^\s*(\d+(?:\.\d+)?)\s?%', after)
    return float(m.group(1)) if m else None
def extract(name, desc):
    found={}
    for src,text in (('product name',name),('brand description',desc)):
        low=text.lower()
        for aid,label,rx in A:
            for m in re.finditer(rx, low):
                if src=='brand description' and (NEG_BEFORE.search(low[max(0,m.start()-60):m.start()]) or NEG_AFTER.search(low[m.end():m.end()+6])): continue
                pct=pct_near(low,m.start(),m.end(),src=='product name')
                if pct is not None and pct>40: pct=None
                key=aid
                if key in found:
                    if found[key]['pct'] is None and pct is not None: found[key].update(pct=pct, source=src)
                    continue
                # vitamin C: a specific form beats "form not stated"
                if aid=='vitc_derivative' and 'form not stated' in label and any(f['id']=='vitc_derivative' for f in found.values()): continue
                found[key]={'id':aid,'label':label,'pct':pct,'source':src}
                break
    vals=list(found.values())
    if any(v['id']=='ascorbic' or (v['id']=='vitc_derivative' and 'not stated' not in v['label']) for v in vals):
        vals=[v for v in vals if 'not stated' not in v['label']]
    return vals
def claims(name, desc):
    t=(name+' '+desc).lower()
    c={}
    if re.search(r'fragrance[- ]free|no (added |artificial )?(fragrance|perfume)|without (added )?fragrance|unscented|0% fragrance', t): c['fragranceFree']=True
    elif re.search(r'\bfragrance\b|\bperfume\b|fragranced', t): c['fragrance']=True
    spf=re.search(r'spf\s*(\d{2,3})', t); 
    if spf: c['spf']=int(spf.group(1))
    if re.search(r'pa\s*\+{3,4}|broad[- ]spectrum|uva\s*(\+|and|&|/)\s*uvb|uva protection', t): c['broadSpectrum']=True
    if re.search(r'\bmineral\b|physical sunscreen', name.lower()): c['mineral']=True
    if re.search(r'water[- ]resistant|sweat[- ]?proof|sweat[- ]resistant', t): c['waterResistant']=True
    return c
def valid_inci(s): return bool(s) and bool(re.match(r'\s*(aqua|water|glycerin|purified water|deionized water)', s, re.I)) and s.count(',')>=7
out=[]
for p in ps:
    desc=clean_text(p['body'])
    if p['url'] in CACHE and not p.get('inci'): p['inci']=CACHE[p['url']]['inci']; p['inci_source']=CACHE[p['url']]['inci_source']
    inci=p.get('inci') if valid_inci(p.get('inci')) else (p.get('inci_body') if valid_inci(p.get('inci_body')) else None)
    rec={'source':'brand','source_id':f"{p['key']}-{p['handle']}"[:90],'source_url':p['url'],'brand':p['brand'],'name':p['name'],'category':p['category'],
         'quantity':p['size'],'inci':inci,'inci_source':(p.get('inci_source') or p['url']) if inci else None,
         'key_actives':None if inci else extract(p['name'],desc),'claims':claims(p['name'],desc),
         'price':{'amount':p['mrp'],'currency':'INR','note':'MRP on brand website','source_url':p['url'],'captured':CAPTURED},'image_hint':p['image']}
    out.append(rec)
# Cetaphil India
for c in json.load(open('cet/cet.json')):
    name=re.sub(r'\s+\d+\s?(ml|g)\b.*$','',c['name'],flags=re.I).replace(' - 150ml','').replace(' - 30ml','').strip(' -')
    n=name.lower()
    cat='cleanser' if re.search(r'cleanser|wash',n) else 'sunscreen' if 'spf' in n else 'serum' if re.search(r'serum|toner',n) else 'moisturizer'
    inci=c['inci'] if valid_inci(c['inci']) else None
    sz=re.search(r'(\d+(?:\.\d+)?)\s?(ml|g)',(c['size'] or ''),re.I)
    out.append({'source':'brand','source_id':'cetaphil-'+re.sub(r'[^a-z0-9]+','-',n).strip('-')[:70],'source_url':c['url'],'brand':'Cetaphil','name':name,'category':cat,
      'quantity':(sz.group(1)+' '+sz.group(2).lower()) if sz else None,'inci':inci,'inci_source':c['url'] if inci else None,
      'key_actives':None if inci else extract(name,''),'claims':claims(name,''),'price':None,'image_hint':None})
# keep source_ids unique (the photo pack is keyed by source_id; ids are cut to 90 characters)
used=set()
for r in out:
    if r['source_id'] in used: r['source_id']=r['source_id'][:86]+'-2'
    used.add(r['source_id'])
# de-duplicate identical full INCI within a brand
seen={}; final=[]
for r in out:
    k=(r['brand'], re.sub(r'\W+','',(r['inci'] or '').lower())[:400]) if r['inci'] else None
    if k and k in seen: continue
    if k: seen[k]=1
    final.append(r)
final.sort(key=lambda r:(r['brand'],['cleanser','first_cleanser','serum','eye','moisturizer','sunscreen'].index(r['category']),r['name']))
json.dump(final,open('products.json','w'),indent=1, ensure_ascii=False)
c=collections.Counter(r['brand'] for r in final); print(len(final), dict(c))
print('full INCI', sum(1 for r in final if r['inci']), '| key actives only', sum(1 for r in final if not r['inci']), '| no actives found', sum(1 for r in final if not r['inci'] and not r['key_actives']))
print(collections.Counter(r['category'] for r in final))
