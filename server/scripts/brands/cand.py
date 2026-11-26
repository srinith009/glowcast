import json, re, collections
BR = {'pilgrim':'Pilgrim','plum':'Plum','minimalist':'Minimalist','chemistatplay':'Chemist at Play','dotandkey':'Dot & Key','deconstruct':'Deconstruct','foxtale':'Foxtale','dermaco':'The Derma Co','drsheths':"Dr. Sheth's",'reequil':"Re'equil",'aqualogica':'Aqualogica','mamaearth':'Mamaearth','simple':'Simple'}
EXCL = re.compile(r"\b(combo|kit|pack of|duo|trio|set|regime|regimen|routine|bundle|mini|minis|sample|trial|free|gift|hair|scalp|shampoo|conditioner|body|lip|lips|baby|kids|mask|masque|sheet|scrub|deo|deodorant|roll[- ]?on|perfume|mist|tint|tinted|foundation|lipstick|kajal|nail|beard|underarm|foot|feet|hand|soap|bath|shower|refill|stick|patch|patches|pimple patch|wipes|bundle|combo|duo|x\s?2|2x|pack|essentials|collection|cushion|primer|bb cream|cc cream|concealer|compact|powder|blush|highlighter|serum foundation|sunstick|massage|oil-?control blotting|razor|shaving|after ?shave|wax|bleach|tan removal|de-?tan|ubtan|neck|bust|stretch|intimate|pregnancy|candle|merch|tote|pouch|fragrance|edp|cologne|nose strip|strip|spray|derma roller|tool|device|gua sha|brush|sponge|curler|tweezer|razor|curl|frizz|shine serum|mosquito|repellent)\b", re.I)
def cat(t):
    t=t.lower()
    if re.search(r'under[- ]?eye|eye (cream|gel|serum|balm)|\beye\b', t): return 'eye'
    if re.search(r'sunscreen|sun screen|\bspf\b|sunblock|sun (gel|fluid|lotion|cream|serum|essence)', t): return 'sunscreen'
    if re.search(r'micellar water|cleansing (balm|oil|butter|water)|makeup remover|make-up remover|make up remover', t) or (re.search(r'micellar', t) and not re.search(r'wash|cleanser|foam|gel', t)): return 'first_cleanser'
    if re.search(r'face ?wash|cleanser|cleansing (gel|foam|lotion|milk)|foaming wash|face foam', t): return 'cleanser'
    if re.search(r'serum|toner|essence|ampoule|exfoliant|exfoliating (liquid|solution|toner)|peel(ing)? solution|\bsolution\b|face oil|facial oil|booster|drops|\bactives?\b', t): return 'serum'
    if re.search(r'moisturi[sz]|gel[- ]?cream|cream[- ]?gel|face cream|night cream|day cream|\bcream\b|\bgel\b|lotion|balm|butter|emulsion', t): return 'moisturizer'
    return None
rows=[]
for k,brand in BR.items():
    for p in json.load(open(f'{k}.json')):
        t=p['title']; pt=p.get('product_type') or ''; tags=' '.join(p.get('tags') or []) if isinstance(p.get('tags'),list) else (p.get('tags') or '')
        if EXCL.search(t) or re.search(r'combo|kit|bundle|free|gift|tryplum|pocket', pt, re.I): continue
        c=cat(t)
        if not c: continue
        rows.append({'key':k,'brand':brand,'title':t,'handle':p['handle'],'site':p['_site'],'cat':c,'ptype':pt,'id':p['id'],
                     'variants':[{'title':v['title'],'price':v['price'],'compare':v.get('compare_at_price'),'available':v.get('available'),'sku':v.get('sku'),'barcode':v.get('barcode')} for v in p['variants']],
                     'image':(p['images'][0]['src'] if p.get('images') else None),'body':p.get('body_html') or ''})
json.dump(rows,open('cand.json','w'))
c=collections.Counter((r['brand']) for r in rows); print(len(rows)); print(c)
print(collections.Counter(r['cat'] for r in rows))
