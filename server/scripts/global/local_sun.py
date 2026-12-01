"""Country-specific sunscreens (UK, Canada, Australia) from each brand's local website.
Sunscreens are regulated per country, so each one is listed only where that local site sells it."""
import json, sys, os, re, hashlib, html as H
here=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,here); import page
src=open(os.path.join(here,'gbuild.py')).read(); exec(src[:src.index('# ---------- SFCC')])
PICKS=[
 ('GB','CeraVe','https://www.cerave.co.uk/skincare/moisturisers/am-facial-moisturising-lotion-spf30'),
 ('GB','CeraVe','https://www.cerave.co.uk/skincare/moisturisers/am-facial-moisturising-lotion-spf50'),
 ('GB','CeraVe','https://www.cerave.co.uk/skincare/spf/invisible-hydrating-fluid-sunscreen-spf50-plus'),
 ('GB','CeraVe','https://www.cerave.co.uk/skincare/spf/invisible-dry-touch-fluid-sunscreen-spf50-plus'),
 ('GB','Eucerin','https://www.eucerin.co.uk/products/sun-protection/sun-fluid-sensitive-protect-spf-50plus'),
 ('GB','Eucerin','https://www.eucerin.co.uk/products/sun-protection/sun-fluid-photoaging-control-spf-30'),
 ('GB','Neutrogena','https://www.neutrogena.co.uk/skincare/moisturisers/hydro-boost-spf-50'),
 ('GB','Neutrogena','https://www.neutrogena.co.uk/suncare/ultra-sheer-range/hydrating-lotion-spf50'),
 ('GB','Cetaphil','https://www.cetaphil.co.uk/moisturisers/facial-moisturisers-serums/daily-defence-cream-spf-50/3499320016162.html'),
 ('CA','CeraVe','https://www.cerave.ca/en-ca/skincare/moisturizers/facial-moisturizers/am-facial-moisturizing-lotion-spf-50'),
 ('CA','CeraVe','https://www.cerave.ca/en-ca/skincare/moisturizers/ultra-light-moisturizing-lotion-spf-30'),
 ('CA','Neutrogena','https://www.neutrogena.ca/face/moisturizer-hydration-serum/hydro-boost-hyaluronic-acid-moisturizer-with-spf-50'),
 ('CA','Neutrogena','https://www.neutrogena.ca/sun/face-protection/neutrogena-ultra-sheer-face-serum-sunscreen-spf-50'),
 ('CA','Neutrogena','https://www.neutrogena.ca/sun/face-protection/neutrogena-clear-face-lotion'),
 ('CA','Cetaphil','https://www.cetaphil.ca/en/moisturizers/spf-moisturizers/daily-facial-moisturizer-spf-50/772618070507.html'),
 ('CA','Cetaphil','https://www.cetaphil.ca/en/moisturizers/spf-moisturizers/pro-dermacontrol%C2%AE-oil-control-moisturizer-spf-30/772618251203.html'),
 ('CA','Eucerin','https://www.en.eucerin.ca/products/sun-protection/age-defense-spf-50-face-sunscreen-lotion'),
 ('CA','Eucerin','https://www.en.eucerin.ca/products/sun-protection/anti-shine-spf-50-face-sunscreen-lotion'),
 ('AU','Neutrogena','https://www.neutrogena.com.au/sun/spf50/hydroboost-face-lotion-spf50-85ml'),
 ('AU','Neutrogena','https://www.neutrogena.com.au/sun/spf50/ultra-sheer-face-fluid-spf50-40ml'),
 ('AU','Cetaphil','https://www.cetaphil.com.au/sheer-mineral-sunscreen-face-drops-spf-50/302994110001.html'),
 ('AU','Cetaphil','https://www.cetaphil.com.au/sunscreens/daily-defence-cream-spf-50/85181.html'),
 ('AU','Cetaphil','https://www.cetaphil.com.au/sunscreens/sun-spf50%2B-ultra-light-lotion/31512.html'),
]
CUR={'GB':'GBP','CA':'CAD','AU':'AUD'}; LBL={'GB':'UK','CA':'Canadian','AU':'Australian'}
out=[]
for cc,b,u in PICKS:
    try: s,t=page.fetch(u)
    except Exception as e: print('fail',u,e,file=sys.stderr); continue
    if s!=200 or 'Just a moment' in t[:3000]: print('skip',s,u,file=sys.stderr); continue
    x=page.info_from(u,s,t); full=page.text(t)
    name=tidy(x.get('name') or '',b)
    if not name: print('noname',u,file=sys.stderr); continue
    if not re.search(r'spf',name,re.I):
        m=re.search(r'spf[-\s]?(\d{2})(plus|\+)?',u,re.I)
        if m: name+=f" SPF {m.group(1)}{'+' if m.group(2) else ''}"
    desc=(x.get('desc') or '')
    c=claims(name+' '+u.replace('-',' '),desc)
    if 'spf' not in c:
        m=re.search(r'SPF\s?(\d{2})',(x.get('name') or '')+' '+desc) or re.search(r'SPF\s?(\d{2})',full)
        if m: c['spf']=int(m.group(1)); name+=f" SPF {m.group(1)}"
    if re.search(r'broad spectrum|UVA\s*/\s*UVB|UVA and UVB|UVA & UVB|UVA/UVB|UVA protection|UVA-PF',full,re.I): c['broadSpectrum']=True
    drug=drug_actives(full)
    inci=x.get('inci') if valid_inci(x.get('inci')) else None
    if drug: inci=None
    ka=None if inci else (drug_keyactives(drug)+[a for a in extract(name,desc) if a['id'] not in ('zinc_oxide','titanium_dioxide','avobenzone')])
    price=None
    if x.get('price') and (x.get('currency') or CUR[cc])==CUR[cc]:
        price={'amount':float(x['price']),'currency':CUR[cc],'note':f"Price on the brand's {LBL[cc]} website",'source_url':u,'captured':CAPTURED}
    out.append({'source':'brand','source_id':f"gl-{cc.lower()}-{slug(b)}-{slug(name)[:60]}",'source_url':u,'brand':b,'name':name,'category':'sunscreen','quantity':None,
        'inci':inci,'inci_source':u if inci else None,'key_actives':ka,'claims':c,'markets':[cc],'price':price})
    print(cc,b,name,'|',c,'|',('INCI' if inci else [k['id'] for k in ka]),'|',price and price['amount'],file=sys.stderr)
json.dump(out,open(sys.argv[1],'w'),indent=1,ensure_ascii=False); print(len(out))
