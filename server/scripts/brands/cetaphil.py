import re, subprocess, html, json, time
urls=[u.strip() for u in open('urls.txt') if u.strip() and not re.search(r'body|syndet|kids', u)]
out=[]
for u in urls:
    full='https://www.cetaphil.in'+u
    h=subprocess.run(['curl','-s','-m','40','-L','-A','Mozilla/5.0',full],capture_output=True).stdout.decode('utf-8','ignore')
    t=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',re.sub(r'<(script|style)[^>]*>.*?</\1>',' ',h,flags=re.S|re.I))))
    name=(re.search(r'<h1[^>]*>(.*?)</h1>',h,re.S) or [None,''])[1]; name=re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>','',name))).strip()
    price=re.findall(r'₹\s?([\d,]+(?:\.\d+)?)',t)
    m=re.search(r'Ingredients?\s*:?\s*((?:[A-Za-z0-9\-\(\)/\.\' ]{2,90},\s*){5,}[A-Za-z0-9\-\(\)/\.\' ]{2,90})',t,re.I)
    inci=m.group(1).strip() if m else None
    size=re.search(r'(\d+(?:\.\d+)?)\s?(ml|g|gm)\b',name+' '+t[:3000],re.I)
    out.append({'url':full,'name':name,'prices':price[:4],'inci':inci,'size':size.group(0) if size else None})
    print(name,'|',price[:3],'|',size.group(0) if size else None,'|',(inci or '')[:90],flush=True); time.sleep(1)
json.dump(out,open('cet.json','w'),indent=1)
