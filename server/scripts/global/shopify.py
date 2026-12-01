import requests, json, sys, time
UA={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36"}
out={}
for k,base in json.loads(sys.argv[1]).items():
    items=[]; 
    for page in range(1,8):
        r=requests.get(f"{base}/products.json?limit=250&page={page}",headers=UA,timeout=40,allow_redirects=True)
        if r.status_code!=200: print(k,'status',r.status_code,r.url,file=sys.stderr); break
        ps=r.json().get('products',[])
        if not ps: break
        items+=ps; time.sleep(1)
    out[k]={'base':base,'final':r.url.split('/products.json')[0],'products':items}
    print(k,len(items),file=sys.stderr)
json.dump(out,open(sys.argv[2],'w'))
