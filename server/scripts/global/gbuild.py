"""Build the global (US/UK/CA/AU) product list from official brand websites."""
import json, re, sys, os, hashlib, html as H
sys.path.insert(0, os.path.dirname(__file__)); import page
CAPTURED='2026-12-01'
BRAND={'cerave':'CeraVe','ordinary':'The Ordinary','cetaphil_us':'Cetaphil','neutrogena':'Neutrogena','bioderma':'Bioderma','eucerin':'Eucerin','vanicream':'Vanicream','paulas':"Paula's Choice",'drunk':'Drunk Elephant','clinique':'Clinique','inkey':'The INKEY List','cosrx':'COSRX','boj':'Beauty of Joseon','anua':'Anua','skin1004':'SKIN1004'}
ALL=['US','GB','CA','AU']
MARKETS={'Vanicream':['US','CA']}
# ---- active / claims extraction (same rules as the India catalogue build) ----
A=[('hpr','Hydroxypinacolone Retinoate',r'granactive retinoid|hydroxypinacolone retinoate|\bhpr\b'),('retinal','Retinal',r'\bretinal(?:dehyde)?\b'),('retinol','Retinol',r'\bretinol\b(?! ?alternative)'),('bakuchiol','Bakuchiol',r'bakuchiol'),('glycolic','Glycolic Acid',r'glycolic'),('lactic','Lactic Acid',r'lactic acid|\blactic\b'),('mandelic','Mandelic Acid',r'mandelic'),('salicylic','Salicylic Acid',r'salicylic|\bbha\b'),('pha','Gluconolactone (PHA)',r'gluconolactone|lactobionic|\bpha\b'),('bpo','Benzoyl Peroxide',r'benzoyl peroxide'),('azelaic','Azelaic Acid',r'azelaic|azeloyl'),('sulfur','Sulfur',r'\bsulfur\b|\bsulphur\b'),('zinc_pca','Zinc PCA',r'zinc pca|zinc gluconate|\bzinc\b(?! ?oxide)'),('niacinamide','Niacinamide',r'niacinamide|nicotinamide|vitamin b3|\bniacin\b'),('vitc_derivative','Vitamin C (ethyl ascorbic acid)',r'ethyl ascorbic|3-o-ethyl'),('vitc_derivative','Vitamin C (sodium ascorbyl phosphate)',r'sodium ascorbyl phosphate'),('vitc_derivative','Vitamin C (ascorbyl glucoside)',r'ascorbyl glucoside'),('vitc_derivative','Vitamin C (ascorbyl tetraisopalmitate)',r'tetraisopalmitate|tetrahexyldecyl'),('vitc_derivative','Vitamin C (magnesium ascorbyl phosphate)',r'magnesium ascorbyl'),('ascorbic','L-Ascorbic Acid',r'l-ascorbic|\bascorbic acid'),('vitc_derivative','Vitamin C (form not stated)',r'vitamin[ -]c\b|vit c\b|vita c\b'),('alpha_arbutin','Alpha Arbutin',r'arbutin'),('tranexamic','Tranexamic Acid',r'tranexamic|\btxa\b'),('kojic','Kojic Acid',r'kojic'),('licorice','Licorice Extract',r'licorice|liquorice|glycyrrh'),('caffeine','Caffeine',r'caffeine'),('peptides','Peptides',r'peptide|matrixyl|argireline'),('ferulic','Ferulic Acid',r'ferulic'),('green_tea','Green Tea Extract',r'green tea|camellia sinensis'),('resveratrol','Resveratrol',r'resveratrol'),('hyaluronic','Hyaluronic Acid',r'hyaluron|\bhyalu\b'),('urea','Urea',r'\burea\b'),('panthenol','Panthenol (Vitamin B5)',r'panthenol|vitamin b5|pro-?vitamin b5|\bb5\b'),('ceramides','Ceramides',r'ceramide'),('squalane','Squalane',r'squalane'),('shea','Shea Butter',r'\bshea\b'),('centella','Centella Asiatica (Cica)',r'\bcica\b|centella|madecassoside'),('oat','Oat Extract',r'colloidal oat|\boat(s|meal)?\b|avena'),('tea_tree','Tea Tree Oil',r'tea tree|tea-trica'),('tocopherol','Vitamin E',r'vitamin e\b|tocopher'),('zinc_oxide','Zinc Oxide',r'zinc oxide'),('titanium_dioxide','Titanium Dioxide',r'titanium dioxide'),('modern_uva','Modern UVA filter (Tinosorb/Uvinul)',r'tinosorb|uvinul a|bemotrizinol|bisoctrizole|diethylamino hydroxybenzoyl|methylene bis-?benzotriazolyl|bis-ethylhexyloxyphenol'),('avobenzone','Avobenzone',r'avobenzone|butyl methoxydibenzoylmethane')]
NEG_BEFORE=re.compile(r"(\bfree\b|\bno\b|without|unlike|instead of|than\b|\bvs\.?|versus|avoid|don't|do not|alongside|pair(ed)?\b|layer|with your|after using|before using|compatible|follow (it )?(up )?with)[^.;|]{0,35}$", re.I)
NEG_AFTER=re.compile(r'^[\s\-]{0,2}(free|-free)', re.I)
STOP=re.compile(r'\b(how to use|directions|faq|frequently asked|disclaimer|manufactured|distributed by|country of origin|full ingredient|ingredients\s*:|caution|warning|storage|reviews?\b)\b', re.I)
def clean_text(h, cut=True):
    t=re.sub(r'\s+',' ',H.unescape(re.sub(r'<[^>]+>',' | ',re.sub(r'<(script|style)[^>]*>.*?</\1>',' ',h or '',flags=re.S|re.I))))
    if cut:
        m=STOP.search(t); t=t[:m.start()] if m else t
    return t[:2500]
def pct_near(text,s,e,in_name=False):
    before=text[max(0,s-26 if in_name else s-12):s]; after=text[e:e+10]
    m=re.search(r'(\d+(?:\.\d+)?)\s?%\s*(?:of\s+)?$',before) or re.search(r'^\s*(\d+(?:\.\d+)?)\s?%',after) or (in_name and re.search(r'(\d+(?:\.\d+)?)\s?%?\s*$',before) and None)
    return float(m.group(1)) if m else None
def extract(name,desc,extra=()):
    found={}
    for src,text in (('drug facts',' '.join(extra)),('product name',name),('brand description',desc)):
        low=text.lower()
        for aid,label,rx in A:
            for m in re.finditer(rx,low):
                if src=='brand description' and (NEG_BEFORE.search(low[max(0,m.start()-60):m.start()]) or NEG_AFTER.search(low[m.end():m.end()+6])): continue
                pct=pct_near(low,m.start(),m.end(),src=='product name')
                if pct is not None and pct>40: pct=None
                if aid in found:
                    if found[aid]['pct'] is None and pct is not None: found[aid].update(pct=pct,source=src)
                    continue
                if aid=='vitc_derivative' and 'form not stated' in label and any(f['id']=='vitc_derivative' for f in found.values()): continue
                found[aid]={'id':aid,'label':label,'pct':pct,'source':src}; break
    vals=list(found.values())
    if any(v['id']=='ascorbic' or (v['id']=='vitc_derivative' and 'not stated' not in v['label']) for v in vals): vals=[v for v in vals if 'not stated' not in v['label']]
    return vals
def claims(name,desc,inci=''):
    t=(name+' '+desc).lower(); c={}
    if re.search(r'fragrance[- ]free|no (added |artificial )?(fragrance|perfume)|without (added )?fragrance|unscented|0% fragrance|free of fragrance|free from fragrance',t): c['fragranceFree']=True
    elif re.search(r'\bfragrance\b|\bperfume\b|fragranced',t) and not re.search(r'(fragrance|perfume)[^.]{0,30}free',t): c['fragrance']=True
    spf=re.search(r'spf\s*(\d{2,3})',t)
    if spf: c['spf']=int(spf.group(1))
    if re.search(r'pa\s*\+{3,4}|broad[- ]spectrum|uva\s*(\+|and|&|/)\s*uvb|uva protection|uva/uvb',t): c['broadSpectrum']=True
    if re.search(r'\bmineral\b|physical sunscreen|100% zinc',name.lower()): c['mineral']=True
    if re.search(r'water[- ]resistant|sweat[- ]?proof|sweat[- ]resistant',t): c['waterResistant']=True
    return c
START=r'(aqua|water|eau|glycerin|butylene glycol|propanediol|dipropylene glycol|centella asiatica|snail secretion|houttuynia|oryza sativa|camellia sinensis|squalane|caprylic|niacinamide|panax ginseng|propolis|prunus|saccharomyces|hydrolyzed|sodium hyaluronate|ethylhexyl|homosalate|dimethicone|cyclopentasiloxane|isododecane|ascorbic acid|lactobacillus|mineral oil|petrolatum|paraffinum|coco-?|cetearyl|helianthus|simmondsia|aloe)'
def valid_inci(s): return bool(s) and bool(re.match(r'\s*'+START,s,re.I)) and s.count(',')>=7 and len(s)<4000
DRUG=re.compile(r'(?:active|medicinal) ingredients?\s*(?:\(s\))?\s*:?\s*(?:purpose\s*:?\s*)?((?:[A-Za-z][A-Za-z \-]{2,40}?\s*\(?\d+(?:\.\d+)?\s?%\)?[\s,;]*(?:[A-Za-z ]{0,30}?(?:protectant|sunscreen|treatment|medication)s?)?[\s,;]*){1,6})',re.I)
def drug_actives(tx):
    """Actives from a US drug-facts label or a Canadian 'medicinal ingredients' list."""
    m=re.search(r'active ingredients?|medicinal ingredients?|ingredients\s+medicinal',tx,re.I)
    if not m: return []
    seg=tx[m.end():m.end()+400]
    cut=re.search(r'inactive|non-?\s?medicinal|\buses\b|warnings|directions|other ingredients',seg,re.I)
    return re.findall(r'([A-Za-z][A-Za-z \-]{2,40}?)\s*\(?(\d+(?:\.\d+)?)\s?%',seg[:cut.start()] if cut else seg)
DRUGMAP=[(r'avobenzone','avobenzone','Avobenzone'),(r'zinc oxide','zinc_oxide','Zinc Oxide'),(r'titanium dioxide','titanium_dioxide','Titanium Dioxide'),(r'bemotrizinol','modern_uva','Bemotrizinol (Tinosorb S)'),(r'salicylic','salicylic','Salicylic Acid'),(r'benzoyl peroxide','bpo','Benzoyl Peroxide'),(r'adapalene','retinoid_rx','Adapalene'),(r'oxybenzone','oxybenzone','Oxybenzone'),(r'homosalate|octisalate|octocrylene|octinoxate|ensulizole','uvb_organic',None)]
def drug_keyactives(drug):
    out=[]; seen=set()
    for nm,pct in drug:
        for rx,aid,label in DRUGMAP:
            if re.search(rx,nm,re.I) and aid!='retinoid_rx':
                if aid in seen: break
                seen.add(aid); out.append({'id':aid,'label':label or nm.strip().title(),'pct':float(pct),'source':'drug facts label'}); break
    return out
def category(name,url=''):
    n=(name+' '+url).lower()
    if re.search(r'retinoid 2% emulsion|lactic acid 10% \+ ha',n): return 'serum'
    if re.search(r'\beye\b|eye-',name.lower()): return 'eye'
    if re.search(r'spf|sunscreen|\bsun\b|dayscreen|uv filters',n) and not re.search(r'after[- ]sun',n): return 'sunscreen'
    if re.search(r'micellar|cleansing (oil|balm|milk)|butter cleanser|makeup-melting|cleansing water|oil cleanser',n): return 'first_cleanser'
    if re.search(r'cleanser|wash|foam\b|ampoule foam|jelly cleanser|facial soap|cleansing gel|foaming gel|deep cleansing|bha foam',n): return 'cleanser'
    if re.search(r'retino|retinal|spot|acne control gel|clearing gel|blemish|peel|exfoliant|liquid|toner|essence|serum|ampoule|booster|solution|suspension|treatment|drops|arbutin|lotion 2|clarifying lotion|succinic',n) and not re.search(r'moisturi[sz]|cream$|emulsion|lotion$',name.lower()): return 'serum'
    if re.search(r'retinol 0\.\d cream|retinol cream|a-passioni|retinoid 2% emulsion|lactic acid 10%',n): return 'serum'
    return 'moisturizer'
def tidy(name,brand):
    n=H.unescape(name or '').replace('Â®','').replace('®','').replace('™','').replace('Â','')
    n=re.split(r'\s+\|\s+',n)[0]
    n=re.sub(r'^\s*'+re.escape(brand)+r'\s*','',n,flags=re.I)
    n=re.sub(r',?\s*(Super Size,?\s*)?\d+(\.\d+)?\s*(fl\.?\s*oz|oz|ml|g)\.?(\s*(box|bottle|tube|jar))?\.?$','',n,flags=re.I)
    n=re.sub(r'\s+-\s+Eucerin.*$','',n); n=re.sub(r'\s+-\s+\d+ml$','',n,flags=re.I)
    n=re.sub(r'^\[[^\]]*\]\s*','',n); n=re.sub(r'\s*_CPNP$','',n)
    return re.sub(r'\s+',' ',n).strip(' ,-:')
def slug(s): return re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')
out=[]
# ---------- SFCC / brand sites ----------
for x in json.load(open('sfcc.json')):
    b=BRAND[x['brand']]
    if x.get('status')!=200: print('skip',x['url'],file=sys.stderr); continue
    t=open('html/'+hashlib.md5(x['url'].encode()).hexdigest()+'.html').read()
    full=page.text(t)
    name=x.get('name') or ''
    if x['brand']=='bioderma':
        s=x['url'].split('/p/')[1].replace('.html','')
        line=s.split('-')[0].capitalize(); name=line+' '+name if not name.lower().startswith(line.lower()) else name
        name=name.replace('Hydrabio Serum','Hydrabio Serum').replace('Cicabio Creme+','Cicabio Cream+')
    if not name.strip():
        name=x['url'].rstrip('/').split('/')[-1].replace('-',' ').title()
    name=tidy(name,b)
    if x['brand']=='clinique' and 'collections/' in x['url']: continue
    # price
    price=None
    if x['brand']=='cerave':
        m=re.search(r'product-details__price">\s*\$\s?(\d+(?:\.\d\d)?)',t); price=float(m.group(1)) if m else None
    elif x['brand']=='drunk':
        m=re.search(r'name="og-sales-price" value="\$(\d+(?:\.\d\d)?)"',t) or re.search(r'"standard":(\d+(?:\.\d+)?)',t); price=float(m.group(1)) if m else None
    elif x['brand']=='clinique':
        i=t.find('product--main__price'); seg=t[i:i+3000] if i>=0 else ''
        m=re.search(r'data-compare-at-price>\s*\$(\d+(?:\.\d\d)?)',seg) or re.search(r'price-value[^>]*>\s*\$(\d+(?:\.\d\d)?)',seg)
        price=float(m.group(1)) if m else None
    elif x.get('price') not in (None,'') and x['brand'] in ('ordinary','bioderma','paulas'):
        price=float(x['price'])
    # ingredients
    inci=x.get('inci') if valid_inci(x.get('inci')) else None
    drug=drug_actives(full)
    if drug: inci=None   # US drug-facts products list the active separately; use key actives instead of a partial list
    desc=clean_text(t[t.find('<body'):]) if '<body' in t else ''
    desc=(x.get('desc') or '')+' | '+(page.text(H.unescape(x.get('desc') or '')) if x.get('desc') else '')
    ka=None if inci else (drug_keyactives(drug)+[a for a in extract(name,desc) if a['id'] not in {d['id'] for d in drug_keyactives(drug)} and not (drug and a['id'] in ('zinc_oxide','titanium_dioxide','avobenzone','salicylic','bpo'))])
    cat=category(name,x['url'])
    c=claims(name,desc+(' broad spectrum' if drug and cat=='sunscreen' and re.search(r'broad spectrum',full,re.I) else ''))
    if cat=='sunscreen' and 'spf' not in c:
        m=re.search(r'spf\s*(\d{2,3})',full,re.I); c['spf']=int(m.group(1)) if m else c.get('spf')
        if c.get('spf') is None: c.pop('spf',None)
    if cat!='sunscreen': [c.pop(k,None) for k in ('spf','broadSpectrum','waterResistant','mineral')]
    mk=MARKETS.get(b,ALL)
    if cat=='sunscreen' and b in ('CeraVe','Neutrogena','Cetaphil','Eucerin','Vanicream',"Paula's Choice",'Clinique','Drunk Elephant','The Ordinary'): mk=['US']  # US SPF products are FDA-formulated; other countries sell different versions
    if drug and b in ('CeraVe','Neutrogena','Cetaphil','Clinique',"Paula's Choice"): mk=['US']             # US OTC acne drug products
    out.append({'source':'brand','source_id':slug(b)+'-'+slug(name)[:70],'source_url':x['url'],'brand':b,'name':name,'category':cat,'quantity':None,
        'inci':inci,'inci_source':x['url'] if inci else None,'key_actives':ka,'claims':c,'markets':mk,
        'price':({'amount':price,'currency':'USD','note':'US price on brand website','source_url':x['url'],'captured':CAPTURED} if price else None),'_drug':drug})
# ---------- Shopify brands ----------
PICK={'inkey':['hyaluronic-acid-serum','niacinamide-serum','starter-retinol','salicylic-acid-cleanser','oat-cleansing-balm-150ml','omega-water-cream','bio-active-ceramide-moisturizer','tranexamic-acid-serum','polyglutamic-acid-serum','glycolic-acid-toner','pha-toner','caffeine-eye-cream','succinic-acid','peptide-moisturizer','360-acne-clearing-serum'],
'cosrx':['low-ph-good-morning-gel-cleanser','salicylic-acid-daily-gentle-cleanser','advanced-snail-96-mucin-power-essence','advanced-snail-92-all-in-one-cream','bha-blackhead-power-liquid','aha-7-whitehead-power-liquid-copy','the-retinol-0-1-cream_new-bundle','the-niacinamide-15-serum-번들','the-vitamin-c-23-serum','balancium-comfort-ceramide-cream','full-fit-propolis-light-ampoule','oil-free-ultra-moisturizing-lotion-with-birch-sap','hydrium-green-tea-aqua-soothing-gel-cream','ultra-light-invisible-sunscreen-spf50-pa','aloe-soothing-sun-cream-spf50-pa'],
'boj':['relief-sun-rice-probiotics','dayscreen-moisturizer-sunscreen-us','glow-serum-propolis-niacinamide','ginseng-cleansing-oil','green-plum-refreshing-cleanser','dynasty-cream','revive-eye-serum-ginseng-retinal','calming-barrier-serum','glow-deep-serum-rice-alpha-arbutin','light-on-serum-centella-vita-c','red-bean-water-gel','revive-serum-ginseng-snail-mucin','apricot-blossom-peeling-gel','ginseng-essence-water'],
'anua':['heartleaf-77-soothing-toner','heartleaf-pore-control-cleansing-oil-200ml','heartleaf-quercetinol-pore-deep-cleansing-foam','niacinamide-10-txa-4-serum-2','peach-70-niacinamide-serum-30ml','heartleaf-70-intense-calming-cream-50ml','rice-70-glow-milky-toner','azelaic-acid-10-hyaluron-redness-soothing-serum','rice-ceramide-7-hydrating-barrier-serum','3-ceramide-panthenol-moisture-barrier-cream','bha-2-gentle-exfoliating-toner'],
'skin1004':['skin1004-madagascar-centella-ampoule','hyalu-cica-water-fit-sun-serum-uv','skin1004-madagascar-centella-light-cleansing-oil','skin1004-madagascar-centella-ampoule-foam','skin1004-madagascar-centella-toning-toner','skin1004-madagascar-centella-soothing-cream','poremizing-fresh-ampoule','skin1004-madagascar-centella-hyalu-cica-first-ampoule','madagascar-centella-tone-brightening-capsule-cream-75m','tea-trica-bha-foam','madagascar-centella-hyalu-cica-moisture-cream-75ml']}
S=json.load(open('shop.json'))
for k,hs in PICK.items():
    b=BRAND[k]; base=S[k]['final']; by={p['handle']:p for p in S[k]['products']}
    for h in hs:
        p=by.get(h)
        if not p: print('MISSING',k,h,file=sys.stderr); continue
        vs=[v for v in p['variants'] if not re.search(r'pack|twin|\bx\s?\d|set|bundle|refill',v.get('title') or '',re.I)] or p['variants']
        def ml(v):
            m=re.search(r'(\d+(?:\.\d+)?)\s?(ml|g)\b',v.get('title') or '',re.I); return float(m.group(1)) if m else None
        std=[v for v in vs if ml(v) and ml(v)>=40]
        v=min(std,key=ml) if std else vs[0]
        amt=max(float(v['price'] or 0), float(v.get('compare_at_price') or 0)) or None
        body=p.get('body_html') or ''
        full=clean_text(body,cut=False); desc=clean_text(body)
        inci=page.inci(full); inci=inci if valid_inci(inci) else None
        name=tidy(p['title'],b)
        cat=category(name,h)
        c=claims(name,desc)
        if cat=='sunscreen' and 'spf' not in c:
            try:
                _,pt=page.fetch(f"{base}/products/{h}"); ptx=page.text(pt)
                m=re.search(r'SPF\s?(\d{2})',ptx); 
                if m: c['spf']=int(m.group(1))
                if re.search(r'PA\s?\+{3,4}|broad spectrum',ptx,re.I): c['broadSpectrum']=True
                c['claims_source']=f"{base}/products/{h}"
            except Exception as e: print('spf fetch fail',h,e,file=sys.stderr)
        if cat!='sunscreen': [c.pop(k,None) for k in ('spf','broadSpectrum','waterResistant','mineral')]
        mk=ALL
        if h=='dayscreen-moisturizer-sunscreen-us': mk=['US']
        if h=='relief-sun-rice-probiotics': mk=['GB','CA','AU']
        url=f"{base}/products/{h}"
        qty=v.get('title') if re.search(r'\d\s?(ml|g|oz)',v.get('title') or '',re.I) else None
        out.append({'source':'brand','source_id':slug(b)+'-'+slug(name)[:70],'source_url':url,'brand':b,'name':name,'category':cat,'quantity':qty,
            'inci':inci,'inci_source':url if inci else None,'key_actives':None if inci else extract(name,desc),'claims':c,'markets':mk,
            'price':({'amount':amt,'currency':'USD','note':"list price on the brand's own store",'source_url':url,'captured':CAPTURED} if amt else None)})
# unique ids
used=set()
for r in out:
    while r['source_id'] in used: r['source_id']+='-2'
    used.add(r['source_id'])
json.dump(out,open('global_products.json','w'),indent=1,ensure_ascii=False)
import collections
print(len(out), collections.Counter(r['brand'] for r in out))
print('inci',sum(1 for r in out if r['inci']),'priced',sum(1 for r in out if r['price']), collections.Counter(r['category'] for r in out))
