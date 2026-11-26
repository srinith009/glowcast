import json, subprocess, sys
sites = {'pilgrim':'discoverpilgrim.com','plum':'plumgoodness.com','minimalist':'beminimalist.co','chemistatplay':'chemistatplay.in','dotandkey':'dotandkey.com','deconstruct':'thedeconstruct.in','foxtale':'www.foxtale.in','dermaco':'thedermaco.com','drsheths':'drsheths.com','reequil':'reequil.com','aqualogica':'aqualogica.in','mamaearth':'mamaearth.in','simple':'simpleskincare.in'}
for k, d in sites.items():
    allp = []
    for page in range(1, 10):
        out = subprocess.run(['curl','-s','-m','40','-L',f'https://{d}/products.json?limit=250&page={page}'],capture_output=True).stdout
        try: ps = json.loads(out)['products']
        except Exception as e: print(k, 'page', page, 'err', out[:100]); break
        allp += ps
        if len(ps) < 250: break
    for p in allp: p['_site'] = d
    json.dump(allp, open(f'{k}.json','w'))
    print(k, len(allp), flush=True)
