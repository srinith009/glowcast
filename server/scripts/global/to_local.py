import json,sys,os,re,concurrent.futures as cf
sys.path.insert(0,os.path.dirname(__file__)); import page
ps=json.load(open('global_products.json'))
jobs=[]
for p in ps:
    if p['brand']=='The Ordinary':
        for loc,cc in (('en-gb','GB'),('en-ca','CA'),('en-au','AU')):
            jobs.append((p['source_id'],cc,p['source_url'].replace('/en-us/','/'+loc+'/')))
def one(j):
    sid,cc,u=j
    try:
        s,t=page.fetch(u)
        if s!=200: return (sid,cc,u,None,None,s)
        pr=page.ld(t); pr=pr[0] if pr else {}
        a,c=page.offer(pr) if pr else (None,None)
        return (sid,cc,u,a,c,s)
    except Exception as e: return (sid,cc,u,None,None,str(e))
res={}
with cf.ThreadPoolExecutor(5) as ex:
    for sid,cc,u,a,c,s in ex.map(one,jobs):
        print(cc,s,a,c,u.split('/')[-1][:50])
        if a: res.setdefault(sid,{})[cc]={'amount':float(a),'currency':c,'source_url':u}
json.dump(res,open('to_local.json','w'),indent=1)
