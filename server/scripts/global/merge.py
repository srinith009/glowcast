"""Merge the global catalogue (global_products.json + to_local.json) into server/data/products.json.
India products get markets ["IN"]; global products keep the markets set in gbuild.py."""
import json, sys
products_path, glob_path, local_path = sys.argv[1:4]
extra = json.load(open(sys.argv[4])) if len(sys.argv) > 4 else []   # local_sun.py output (ids already prefixed)
cur = [p for p in json.load(open(products_path)) if (p.get('markets') or ['IN']) == ['IN']]
for p in cur: p['markets'] = ['IN']
local = json.load(open(local_path))
glob = json.load(open(glob_path))
for p in glob:
    p.pop('_drug', None)
    cs = p['claims'].pop('claims_source', None)
    if cs: p['claims_source'] = cs
    lp = local.get(p['source_id'])
    if p['brand'] == 'The Ordinary':
        # sold in a country only if the brand's site for that country lists it
        p['markets'] = [m for m in p['markets'] if m == 'US' or (lp and m in lp)]
    if lp: p['local_prices'] = lp
    if not p['source_id'].startswith('gl-'): p['source_id'] = 'gl-' + p['source_id']   # keep clear of India catalogue ids (e.g. Cetaphil India)
glob += extra
# Hand checks against the brand pages: tidier display names, and one SPF the page states in its title
# (cerave.com 'AM Facial Moisturizing Lotion' page: "AM Facial Moisturizing Lotion SPF 30").
FIX = {
  'gl-cerave-am-facial-moisturizing-lotion': {'name': 'AM Facial Moisturizing Lotion SPF 30', 'spf': 30},
  'gl-cerave-pm-facial-moisturizing-lotion-lightweight-night-moisturizer': {'name': 'PM Facial Moisturizing Lotion'},
  'gl-neutrogena-collagen-bank-night-moisturizer-normal-to-combination-skin-2-fl-oz': {'name': 'Collagen Bank Night Moisturizer'},
  'gl-neutrogena-oil-free-moisture-combination-skin': {'name': 'Oil-Free Moisture for Combination Skin'},
  'gl-eucerin-gentle-cleansing-hydrating-cleansing-gel': {'name': 'Hydrating Cleansing Gel'},
  'gl-eucerin-advanced-hydration-ultra-light-spf-50-face-sunscreen': {'name': 'Advanced Hydration Ultra Light Face Sunscreen SPF 50'},
  'gl-gb-cerave-invisible-hydrating-fluid-sunscreen-spf-50': {'name': 'Invisible Hydrating Fluid Sunscreen SPF 50+'},
  'gl-gb-cerave-invisible-dry-touch-fluid-sunscreen-spf-50': {'name': 'Invisible Dry Touch Fluid Sunscreen SPF 50+'},
  'gl-cetaphil-sheer-mineral-sunscreen-face-drops-spf-50': {'name': 'Sheer Mineral Sunscreen Face Drops SPF 50'},
  'gl-bioderma-sebium-pore-refiner': {'name': 'Sebium Pore Refiner'},
  'gl-bioderma-hydrabio-rich': {'name': 'Hydrabio Rich'},
  'gl-cosrx-full-fit-propolis-light-ampoule': {'name': 'Full Fit Propolis Light Ampoule'},
}
for p in glob:
    f = FIX.get(p['source_id'])
    if f:
        p['name'] = f.get('name', p['name'])
        if 'spf' in f: p['claims']['spf'] = f['spf']
ids = {p['source_id'] for p in cur}
assert not ids & {p['source_id'] for p in glob}
json.dump(cur + glob, open(products_path, 'w'), indent=1, ensure_ascii=False)
print(len(cur), 'India +', len(glob), 'global =', len(cur) + len(glob))
