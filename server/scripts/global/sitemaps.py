import re, sys, json, gzip, requests, concurrent.futures as cf
UA={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36","Accept-Language":"en-US,en;q=0.9"}
def get(u):
    try:
        r=requests.get(u,headers=UA,timeout=30)
        b=r.content
        if u.endswith('.gz'): b=gzip.decompress(b)
        return r.status_code,b.decode('utf8','ignore')
    except Exception as e: return 0,str(e)
def walk(u,depth=0,out=None):
    out=out if out is not None else []
    s,t=get(u)
    locs=re.findall(r'<loc>\s*(.*?)\s*</loc>',t)
    if '<sitemapindex' in t:
        for l in locs:
            if depth<3 and not re.search(r'(blog|article|image|video|store|page-|content|category|categories|pages)',l,re.I) or 'product' in l.lower():
                walk(l.replace('&amp;','&'),depth+1,out)
    else: out+= [l.replace('&amp;','&') for l in locs]
    return out
SITES=json.loads(sys.argv[1])
res={}
for k,u in SITES.items():
    urls=walk(u); res[k]=urls; print(k,len(urls),file=sys.stderr)
json.dump(res,open(sys.argv[2],'w'),indent=0)
